import { OllamaClient } from './infrastructure/api/OllamaClient';
import { GitHubClient } from './infrastructure/api/GitHubClient';
import { AgentLoop, ReviewResult, ReviewComment } from './core/domain/agent/AgentLoop';

export interface ReviewOptions {
  githubToken: string;
  ollamaBaseUrl?: string;
  model?: string;
}

export class ReviewAgent {
  /**
   * Analyzes a GitHub Pull Request and returns a stateless JSON object with the review results.
   * @param prUrl The full URL to the GitHub Pull Request (e.g. https://github.com/owner/repo/pull/1)
   * @param options Configuration options including the GitHub token and Ollama model
   * @returns A Promise resolving to the final ReviewResult
   */
  static async analyzePR(prUrl: string, options: ReviewOptions): Promise<ReviewResult> {
    if (!options.githubToken) {
      throw new Error('A GitHub token must be provided in the options.');
    }

    // Parse PR URL
    const urlParts = prUrl.replace('https://github.com/', '').split('/');
    if (urlParts.length < 4 || urlParts[2] !== 'pull') {
      throw new Error(`Invalid GitHub PR URL format. Expected: https://github.com/owner/repo/pull/123. Got: ${prUrl}`);
    }

    const repositoryFullName = `${urlParts[0]}/${urlParts[1]}`;
    const prNumber = parseInt(urlParts[3], 10);

    const githubClient = new GitHubClient(options.githubToken);
    
    // Fetch latest commit ID to post inline comments correctly
    const prDetails = await githubClient.fetchPRDetails(repositoryFullName, prNumber);
    const commitId = prDetails.head.sha;

    const ollamaClient = new OllamaClient(
      options.ollamaBaseUrl || 'http://127.0.0.1:11434',
      options.model || 'qwen2.5-coder:1.5b'
    );

    const agent = new AgentLoop(ollamaClient, githubClient);

    try {
      const result = await agent.runReview(repositoryFullName, prNumber, commitId);
      return result;
    } finally {
      ollamaClient.stopServer();
    }
  }
}

export { AgentLoop, ReviewResult, ReviewComment };
