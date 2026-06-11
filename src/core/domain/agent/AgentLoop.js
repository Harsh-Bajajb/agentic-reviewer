import { agentTools } from './Tools';
export class AgentLoop {
    ollamaClient;
    githubClient;
    reviewRepo;
    constructor(ollamaClient, githubClient, reviewRepo) {
        this.ollamaClient = ollamaClient;
        this.githubClient = githubClient;
        this.reviewRepo = reviewRepo;
    }
    async runReview(jobId, repositoryFullName, prNumber, commitId) {
        console.log(`Starting review for ${repositoryFullName}#${prNumber}`);
        // 1. Fetch diff
        const diff = await this.githubClient.fetchDiff(repositoryFullName, prNumber);
        // 2. Setup initial prompt
        let messages = [
            {
                role: 'system',
                content: `You are an autonomous Code Review Agent.
You will review the following GitHub Pull Request diff.
You have access to tools to fetch file contents, analyze chunks, post inline comments, and post a final summary.
Review the code for bugs, security vulnerabilities, and bad practices.
When you are done reviewing, you MUST call post_summary_comment to finish.`
            },
            {
                role: 'user',
                content: `Here is the PR diff:\n\n${diff}`
            }
        ];
        let isDone = false;
        let loopCount = 0;
        const maxLoops = 15; // Prevent infinite loops
        while (!isDone && loopCount < maxLoops) {
            loopCount++;
            console.log(`Agent Loop Iteration ${loopCount}...`);
            // 3. Call LLM
            const response = await this.ollamaClient.chat(messages, agentTools);
            const message = response.message;
            messages.push(message);
            // 4. Handle tool calls
            if (message.tool_calls && message.tool_calls.length > 0) {
                for (const toolCall of message.tool_calls) {
                    const fnName = toolCall.function.name;
                    const args = toolCall.function.arguments;
                    console.log(`Agent called tool: ${fnName}`, args);
                    let toolResult = '';
                    try {
                        if (fnName === 'fetch_file_content') {
                            toolResult = await this.githubClient.fetchFileContent(repositoryFullName, args.filename, commitId);
                        }
                        else if (fnName === 'analyze_code_chunk') {
                            // We simulate deeper analysis by asking the LLM in a sub-query, or just return an ack
                            toolResult = "Chunk recorded for internal context. Proceed with comments if needed.";
                        }
                        else if (fnName === 'post_inline_comment') {
                            await this.githubClient.postInlineComment(repositoryFullName, prNumber, commitId, args.filename, args.line, args.comment);
                            await this.reviewRepo.addComment({
                                id: crypto.randomUUID(),
                                jobId,
                                filename: args.filename,
                                line: args.line,
                                comment: args.comment,
                                severity: args.severity
                            });
                            toolResult = "Comment posted successfully.";
                        }
                        else if (fnName === 'post_summary_comment') {
                            await this.githubClient.postSummaryComment(repositoryFullName, prNumber, args.summary, args.verdict === 'approve' ? 'APPROVE' : (args.verdict === 'request_changes' ? 'REQUEST_CHANGES' : 'COMMENT'));
                            toolResult = "Summary posted. Review complete.";
                            isDone = true;
                        }
                    }
                    catch (e) {
                        console.error(`Tool ${fnName} failed:`, e);
                        toolResult = `Error executing tool: ${e.message}`;
                    }
                    // Append tool result to messages
                    messages.push({
                        role: 'tool',
                        name: fnName,
                        content: toolResult
                    });
                }
            }
            else {
                // If the model didn't call a tool, force it to summarize or end
                console.log("Model didn't call a tool. Content:", message.content);
                messages.push({
                    role: 'user',
                    content: 'Please conclude the review by calling the post_summary_comment tool if you are finished.'
                });
            }
        }
        if (!isDone) {
            console.warn("Agent loop reached max iterations without concluding.");
            // Fallback summary
            await this.githubClient.postSummaryComment(repositoryFullName, prNumber, "Review ended prematurely due to iteration limits.", 'COMMENT');
        }
        console.log(`Review finished for ${repositoryFullName}#${prNumber}`);
    }
}
