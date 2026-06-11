import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: any; // JSON Schema
  };
}

export class OllamaClient {
  private baseUrl: string;
  private model: string;
  private serverProcess: ChildProcess | null = null;

  constructor(baseUrl: string = 'http://127.0.0.1:11434', model: string = 'qwen2.5-coder:1.5b') {
    this.baseUrl = baseUrl;
    this.model = model;
  }

  async ensureServerRunning() {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`);
      if (res.ok) return; // Server already running natively
    } catch (e) {
      // Server is not running, we must boot the embedded one
      console.log('Ollama is not running. Booting embedded engine...');
      await this.startEmbeddedServer();
    }
  }

  private startEmbeddedServer(): Promise<void> {
    return new Promise((resolve, reject) => {
      const platform = os.platform();
      const binaryName = platform === 'win32' ? 'ollama.exe' : 'ollama';
      const binaryPath = path.resolve(__dirname, '../../../bin', binaryName);

      if (!fs.existsSync(binaryPath)) {
        return reject(new Error(`Embedded Ollama binary not found at ${binaryPath}. Did the postinstall script run?`));
      }

      this.serverProcess = spawn(binaryPath, ['serve'], { detached: true, stdio: 'ignore' });
      this.serverProcess.unref();

      // Wait a few seconds for the server to bind to the port
      setTimeout(() => resolve(), 3000);
    });
  }

  public stopServer() {
    if (this.serverProcess && this.serverProcess.pid) {
      try {
        if (os.platform() === 'win32') {
          spawn('taskkill', ['/pid', this.serverProcess.pid.toString(), '/f', '/t']);
        } else {
          process.kill(-this.serverProcess.pid);
        }
      } catch (e) {}
      this.serverProcess = null;
    }
  }

  async chat(messages: any[], tools?: ToolDefinition[]): Promise<any> {
    await this.ensureServerRunning();

    const payload: any = {
      model: this.model,
      messages,
      stream: false,
    };

    if (tools && tools.length > 0) {
      payload.tools = tools;
    }

    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Ollama API Error: ${response.statusText}`);
    }

    return response.json();
  }
}
