import os from 'os';
import fs from 'fs';
import path from 'path';
import https from 'https';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import AdmZip from 'adm-zip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read package.json to determine which model to download
const pkgPath = path.join(__dirname, '../package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const MODEL_NAME = process.env.AGENTIC_MODEL || (pkg.name === '@agentic-reviewer/model-7b' ? 'qwen2.5-coder:7b' : 'qwen2.5-coder:1.5b');

const BIN_DIR = path.join(__dirname, '..', 'bin');

const getOllamaUrlAndFilename = () => {
  const platform = os.platform();
  const arch = os.arch();

  if (platform === 'win32') {
    return { url: 'https://github.com/ollama/ollama/releases/latest/download/ollama-windows-amd64.zip', filename: 'ollama.exe', isZip: true };
  } else if (platform === 'darwin') {
    return { url: `https://github.com/ollama/ollama/releases/latest/download/ollama-darwin-${arch === 'arm64' ? 'arm64' : 'amd64'}`, filename: 'ollama', isZip: false };
  } else if (platform === 'linux') {
    return { url: `https://github.com/ollama/ollama/releases/latest/download/ollama-linux-${arch === 'arm64' ? 'arm64' : 'amd64'}`, filename: 'ollama', isZip: false };
  }
  throw new Error(`Unsupported platform: ${platform}`);
};

const downloadFile = (url, dest) => {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        return downloadFile(response.headers.location, dest).then(resolve).catch(reject);
      }
      
      if (response.statusCode !== 200) {
        return reject(new Error(`Failed to download: ${response.statusCode}`));
      }

      const totalBytes = parseInt(response.headers['content-length'], 10);
      let downloadedBytes = 0;

      process.stderr.write(`\nDownloading Ollama Engine...\n`);

      response.on('data', (chunk) => {
        downloadedBytes += chunk.length;
        if (totalBytes) {
          const percent = Math.round((downloadedBytes / totalBytes) * 100);
          const bar = '█'.repeat(Math.floor(percent / 5)) + '░'.repeat(20 - Math.floor(percent / 5));
          process.stderr.write(`\r[${bar}] ${percent}% `);
        }
      });

      response.pipe(file);

      file.on('finish', () => {
        file.close();
        process.stderr.write('\n✅ Ollama Engine downloaded successfully.\n');
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => reject(err));
    });
  });
};

const extractZip = async (zipPath, destDir) => {
  return new Promise((resolve, reject) => {
    try {
      process.stderr.write('Extracting Ollama...\n');
      const zip = new AdmZip(zipPath);
      zip.extractAllTo(destDir, true);
      resolve();
    } catch (e) {
      reject(new Error(`Failed to extract zip: ${e.message}`));
    }
  });
};

const pullModel = (ollamaPath, model) => {
  return new Promise((resolve, reject) => {
    process.stderr.write(`\n🚀 Starting Model Download: ${model}\n`);
    process.stderr.write(`This might take a few minutes depending on your internet connection...\n\n`);

    // Start Ollama server in background temporarily to pull the model
    const serveProcess = spawn(ollamaPath, ['serve'], { detached: true, stdio: 'ignore' });
    serveProcess.unref();

    // Wait a brief moment for server to start
    setTimeout(() => {
      const pullProcess = spawn(ollamaPath, ['pull', model], { stdio: 'inherit' });
      
      pullProcess.on('close', (code) => {
        // Kill the temporary server
        try {
          if (os.platform() === 'win32') {
            spawn('taskkill', ['/pid', serveProcess.pid.toString(), '/f', '/t']);
          } else {
            process.kill(-serveProcess.pid);
          }
        } catch (e) {}

        if (code === 0) {
          process.stderr.write(`\n✅ Model ${model} downloaded successfully!\n`);
          resolve();
        } else {
          reject(new Error(`Failed to pull model, exit code ${code}`));
        }
      });
    }, 2000);
  });
};

const findAndRenameExecutable = (dir, expectedName) => {
  const items = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of items) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      const found = findAndRenameExecutable(fullPath, expectedName);
      if (found) return found;
    } else if (item.isFile() && (item.name.toLowerCase().includes('ollama') && item.name.endsWith('.exe'))) {
      const targetPath = path.join(BIN_DIR, expectedName);
      if (fullPath !== targetPath) {
        fs.renameSync(fullPath, targetPath);
      }
      return true;
    }
  }
  return false;
};

async function main() {
  try {
    if (!fs.existsSync(BIN_DIR)) {
      fs.mkdirSync(BIN_DIR, { recursive: true });
    }

    const { url, filename, isZip } = getOllamaUrlAndFilename();
    const finalBinaryPath = path.join(BIN_DIR, filename);
    const downloadDest = path.join(BIN_DIR, isZip ? 'ollama.zip' : filename);

    if (!fs.existsSync(finalBinaryPath)) {
      await downloadFile(url, downloadDest);
      
      if (isZip) {
        await extractZip(downloadDest, BIN_DIR);
        try { fs.unlinkSync(downloadDest); } catch(e) {} // Clean up zip
        
        // Find the extracted .exe and ensure it's named ollama.exe at the root of BIN_DIR
        const found = findAndRenameExecutable(BIN_DIR, filename);
        if (!found) {
           throw new Error("Could not find ollama executable after extracting zip.");
        }
      } else {
        fs.chmodSync(finalBinaryPath, 0o755); // Make executable
      }
    } else {
      process.stderr.write('Ollama Engine already exists. Skipping download.\n');
    }

    await pullModel(finalBinaryPath, MODEL_NAME);
    
    process.stderr.write(`\n🎉 Installation Complete! The Agentic Reviewer SDK is ready to use.\n`);
  } catch (error) {
    console.error(`\n❌ Installation Failed: ${error.message}\n`);
    process.exit(1);
  }
}

main();
