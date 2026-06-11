export const agentTools = [
    {
        type: 'function',
        function: {
            name: 'fetch_file_content',
            description: 'Fetch the full contents of a file to understand broader context beyond a diff chunk.',
            parameters: {
                type: 'object',
                properties: {
                    filename: {
                        type: 'string',
                        description: 'The path of the file to fetch.',
                    },
                },
                required: ['filename'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'analyze_code_chunk',
            description: 'Request deeper analysis of a specific chunk of the diff for bugs, security, or style issues.',
            parameters: {
                type: 'object',
                properties: {
                    filename: {
                        type: 'string',
                    },
                    chunk: {
                        type: 'string',
                        description: 'The code chunk to analyze.',
                    },
                    focus: {
                        type: 'string',
                        description: 'What to focus on: e.g., security, bugs, style.',
                    },
                },
                required: ['filename', 'chunk'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'post_inline_comment',
            description: 'Post a review comment on a specific line of code in the PR.',
            parameters: {
                type: 'object',
                properties: {
                    filename: {
                        type: 'string',
                    },
                    line: {
                        type: 'integer',
                        description: 'The line number in the modified file to comment on.',
                    },
                    comment: {
                        type: 'string',
                        description: 'The review comment.',
                    },
                    severity: {
                        type: 'string',
                        enum: ['info', 'warning', 'error'],
                    },
                },
                required: ['filename', 'line', 'comment', 'severity'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'post_summary_comment',
            description: 'Post the final PR summary comment and conclude the review. Call this when you are done with the review.',
            parameters: {
                type: 'object',
                properties: {
                    summary: {
                        type: 'string',
                        description: 'The overall summary of the review.',
                    },
                    verdict: {
                        type: 'string',
                        enum: ['approve', 'request_changes', 'comment'],
                        description: 'The final verdict for the pull request.',
                    },
                },
                required: ['summary', 'verdict'],
            },
        },
    }
];
