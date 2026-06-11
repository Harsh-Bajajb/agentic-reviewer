import 'dotenv/config';
import { ReviewAgent } from './src/index.js';

async function run() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.error('❌ Please set GITHUB_TOKEN in your environment or .env file.');
    process.exit(1);
  }

  // A generic PR for testing
  const prUrl = 'https://github.com/ushahidi/Ushahidi_Web/pull/105';

  console.log('🚀 Starting Stateless Review via SDK...');
  console.log(`Target: ${prUrl}`);
  console.log('--------------------------------------------------');

  try {
    const result = await ReviewAgent.analyzePR(prUrl, {
      githubToken: token,
      model: 'qwen2.5-coder:1.5b'
    });

    console.log('\n✅ Review Complete!\n');
    console.log('Verdict:', result.verdict);
    console.log('Summary:\n', result.summary);
    
    if (result.comments.length > 0) {
      console.log(`\n💬 Generated ${result.comments.length} inline comments:`);
      result.comments.forEach((c, i) => {
        console.log(`  [${i+1}] ${c.filename}:${c.line} (${c.severity})`);
        console.log(`      ${c.comment}`);
      });
    } else {
      console.log('\n💬 No inline comments were generated.');
    }

  } catch (err) {
    console.error('\n❌ SDK Error:', err);
  }
}

run();
