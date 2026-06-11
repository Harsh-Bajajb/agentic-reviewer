const fs = require('fs');
const files = [
  'src/core/domain/agent/AgentLoop.ts',
  'src/infrastructure/api/GitHubClient.ts',
  'src/infrastructure/api/OllamaClient.ts'
];

files.forEach(f => {
  let content = fs.readFileSync(f, 'utf-8');
  content = content.replace(/\\`/g, '`').replace(/\\\$/g, '$');
  fs.writeFileSync(f, content);
});
