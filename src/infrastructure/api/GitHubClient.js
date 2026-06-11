export class GitHubClient {
    token;
    constructor(token) {
        this.token = token;
    }
    setToken(token) {
        this.token = token;
    }
    async request(endpoint, options = {}) {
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
        const acceptHeader = options.headers?.['Accept'];
        if (acceptHeader === 'application/vnd.github.v3.diff') {
            return response.text();
        }
        return response.json();
    }
    async fetchDiff(repositoryFullName, prNumber) {
        return this.request(`/repos/${repositoryFullName}/pulls/${prNumber}`, {
            headers: { 'Accept': 'application/vnd.github.v3.diff' }
        });
    }
    async fetchFileContent(repositoryFullName, path, ref) {
        return this.request(`/repos/${repositoryFullName}/contents/${path}?ref=${ref}`, {
            headers: { 'Accept': 'application/vnd.github.raw' }
        });
    }
    async postInlineComment(repositoryFullName, prNumber, commitId, path, line, body) {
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
    async postSummaryComment(repositoryFullName, prNumber, body, event) {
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
