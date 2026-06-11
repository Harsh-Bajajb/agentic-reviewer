# Architecture & Use Cases

The **Agentic Reviewer SDK** is completely stateless. By removing tight couplings to databases (like SQLite or PostgreSQL) and queues, we give you the freedom to integrate the AI agent into any architecture.

Below are three common enterprise use cases for integrating the SDK.

---

## 1. The Automated Webhook Server (Express + BullMQ)

If you want the Agent to automatically review Pull Requests the second they are opened on GitHub, you can build a lightweight Express server combined with a Redis-backed queue like BullMQ.

**Architecture Flow:**
1. Developer opens a PR. GitHub fires a webhook event.
2. Your Express server receives the webhook, validates the HMAC signature, and pushes the `prUrl` into a BullMQ queue.
3. Your BullMQ Worker picks up the job and calls `ReviewAgent.analyzePR(prUrl)`.
4. The SDK spins up the embedded Ollama engine, reviews the code, posts comments to GitHub, and returns the final result.
5. You save the result to your own PostgreSQL database for metrics/history.

**Example Worker Implementation:**
```javascript
import { Worker } from 'bullmq';
import { ReviewAgent } from '@agentic-reviewer/core';

const reviewWorker = new Worker('pr-reviews', async job => {
  console.log(`Processing PR: ${job.data.prUrl}`);
  
  // The SDK handles the AI loop locally
  const reviewResult = await ReviewAgent.analyzePR(job.data.prUrl, {
    githubToken: process.env.GITHUB_TOKEN,
    model: 'qwen2.5-coder:7b'
  });

  // Save to your own DB
  await myPostgresDB.insertReviewData(reviewResult);
  
  return reviewResult;
}, { connection: redisConnection });
```

---

## 2. CI/CD Pipeline Integration (GitHub Actions)

You can run the SDK directly inside a GitHub Actions runner. Because the SDK is self-contained and downloads its own Ollama binary, it works beautifully in CI/CD environments.

**Flow:**
- Trigger the action on `pull_request`.
- Run `npm install @agentic-reviewer/core`.
- Execute a simple node script that calls the SDK.
- The SDK reviews the code and posts comments before the PR can be merged.

*(Note: Depending on the size of your runner, you should use the `1.5b` model to ensure the runner has enough RAM and the action finishes quickly).*

---

## 3. Custom Internal Developer Tools (CLI)

If you don't want automated webhooks, you can wrap the SDK in a simple CLI tool for your developers to use on demand.

**Flow:**
- Developer runs `npm run review --pr=123`.
- Your CLI script passes the PR number to the SDK.
- The SDK outputs the review results directly to the terminal console instead of posting them to GitHub, allowing the developer to fix bugs locally before anyone else sees them.
