# Installation & Setup Guide

This guide covers the prerequisites and installation process for the **Agentic Reviewer SDK**.

## Prerequisites

Because the SDK utilizes an embedded version of Ollama, there are **no external system dependencies** required (No Docker, no Python, no C++ build tools). 

However, you must have:
- **Node.js**: v18.x or higher
- **Hardware**: 
  - For the `1.5b` model: At least 8GB of RAM.
  - For the `7b` model: At least 16GB of RAM (A dedicated NVIDIA/AMD GPU or Apple Silicon is highly recommended for faster inference speeds).
- **GitHub Token**: A Personal Access Token (Classic or Fine-Grained) with `repo` permissions to read code and post comments.

## Step 1: Installation

Decide which model package fits your hardware and use case.

### The Lightweight Default (1.5b Model)
Installs the core SDK and downloads the ~1GB `qwen2.5-coder:1.5b` model. Perfect for CI/CD runners or standard laptops.
```bash
npm install @agentic-reviewer/core
```

### The Enterprise Heavyweight (7b Model)
Installs the SDK but downloads the much smarter ~4.7GB `qwen2.5-coder:7b` model. Highly recommended for complex codebases. Just set the `AGENTIC_MODEL` environment variable when running the install command!

```bash
# Mac/Linux:
AGENTIC_MODEL=qwen2.5-coder:7b npm install @agentic-reviewer/core

# Windows (PowerShell):
$env:AGENTIC_MODEL="qwen2.5-coder:7b"; npm install @agentic-reviewer/core
```

### What happens during installation?
When you run the install command, NPM will trigger our `postinstall` script (`install.js`).
1. It detects your operating system (Windows, Mac, or Linux).
2. It downloads the standalone `ollama` executable and places it inside `node_modules/.agentic-reviewer/bin/`.
3. It boots the embedded engine and pulls the AI model weights directly from the registry.
4. You will see a visible progress bar in your terminal during this process.

*(Note: Because the SDK is downloading gigabytes of AI model weights, the first-time installation will take ~5 minutes depending on your internet connection. Subsequent installs in the same cache are instant. By default, NPM hides output and shows a spinning circle. If you want to see the live progress bar in your terminal, append `--foreground-scripts` to your install command!)*

## Step 2: Environment Configuration

Create a `.env` file in the root of your project to securely store your GitHub Token.

```env
GITHUB_TOKEN=ghp_your_secure_personal_access_token_here
```

## Step 3: First Execution

You can now import and use the SDK in your application.

```typescript
import { ReviewAgent } from '@agentic-reviewer/core';

const result = await ReviewAgent.analyzePR('https://github.com/your-org/your-repo/pull/42', {
  githubToken: process.env.GITHUB_TOKEN,
  model: 'qwen2.5-coder:1.5b' // Must match the package you installed
});

console.log(result);
```

When you call `analyzePR`, the SDK automatically spawns the embedded Ollama process in the background, executes the ReAct loop, and shuts the process down when the review is complete!
