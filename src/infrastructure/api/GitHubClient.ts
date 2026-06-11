export class GitHubClient {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  setToken(token: string) {
    this.token = token;
  }

  private async request(endpoint: string, options: RequestInit = {}) {
    if (!this.token) {
      throw new Error('GitHub token is not set');
    }

    const response = await fetch(`https://api.github.com${endpoint}`, {
      ...options,
      headers: {
        'Accept': 'application/vnd.github.v3.diff', // For diffs
        'Authorization': `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`GitHub API Error (${response.status}): ${errorText}`);
    }

    // Return raw text if requesting diff, else JSON
    const acceptHeader = (options.headers as any)?.['Accept'];
    if (acceptHeader === 'application/vnd.github.v3.diff') {
      return response.text();
    }

    return response.json();
  }

  async fetchDiff(repositoryFullName: string, prNumber: number): Promise<string> {
    return this.request(`/repos/${repositoryFullName}/pulls/${prNumber}`, {
      headers: { 'Accept': 'application/vnd.github.v3.diff' }
    });
  }

  async fetchPRDetails(repositoryFullName: string, prNumber: number): Promise<any> {
    return this.request(`/repos/${repositoryFullName}/pulls/${prNumber}`, {
      headers: { 'Accept': 'application/vnd.github.v3+json' }
    });
  }

  async fetchLatestPR(repositoryFullName: string): Promise<number | null> {
    const pulls = await this.request(`/repos/${repositoryFullName}/pulls?state=open&sort=created&direction=desc&per_page=1`, {
      headers: { 'Accept': 'application/vnd.github.v3+json' }
    });
    if (pulls && pulls.length > 0) {
      return pulls[0].number;
    }
    return null;
  }

  async fetchFileContent(repositoryFullName: string, path: string, ref: string): Promise<string> {
    return this.request(`/repos/${repositoryFullName}/contents/${path}?ref=${ref}`, {
      headers: { 'Accept': 'application/vnd.github.raw' }
    });
  }

  async postInlineComment(
    repositoryFullName: string,
    prNumber: number,
    commitId: string,
    path: string,
    line: number,
    body: string
  ): Promise<any> {
    return this.request(`/repos/${repositoryFullName}/pulls/${prNumber}/comments`, {
      method: 'POST',
      headers: { 'Accept': 'application/vnd.github.v3+json' },
      body: JSON.stringify({
        body,
        commit_id: commitId,
        path,
        line,
        side: 'RIGHT'
      })
    });
  }

  async postSummaryComment(repositoryFullName: string, prNumber: number, body: string, event: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT'): Promise<any> {
    return this.request(`/repos/${repositoryFullName}/pulls/${prNumber}/reviews`, {
      method: 'POST',
      headers: { 'Accept': 'application/vnd.github.v3+json' },
      body: JSON.stringify({
        body,
        event
      })
    });
  }
}
