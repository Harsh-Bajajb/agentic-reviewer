import type { OllamaClient } from '../../../infrastructure/api/OllamaClient';
import type { GitHubClient } from '../../../infrastructure/api/GitHubClient';
import { agentTools } from './Tools';

export interface ReviewComment {
  filename: string;
  line: number;
  comment: string;
  severity: string;
}

export interface ReviewResult {
  summary: string;
  verdict: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT';
  comments: ReviewComment[];
}

export class AgentLoop {
  private ollamaClient: OllamaClient;
  private githubClient: GitHubClient;

  constructor(
    ollamaClient: OllamaClient,
    githubClient: GitHubClient
  ) {
    this.ollamaClient = ollamaClient;
    this.githubClient = githubClient;
  }

  async runReview(repositoryFullName: string, prNumber: number, commitId: string): Promise<ReviewResult> {
    console.log(`Starting review for ${repositoryFullName}#${prNumber}`);
    
    // 1. Fetch diff
    const diff = await this.githubClient.fetchDiff(repositoryFullName, prNumber);
    
    // 2. Setup initial prompt
    let messages: any[] = [
      {
        role: 'system',
        content: `You are a strict Senior Security and Performance Code Reviewer.
You will review the following GitHub Pull Request diff.
You have access to tools to post inline comments on specific lines, and post a final summary.

CRITICAL INSTRUCTIONS:
1. DO NOT summarize the PR. DO NOT explain what the code does or what the PR is about.
2. Your ONLY job is to find critical bugs, security flaws, performance bottlenecks, and logic errors.
3. If you find bugs, use the 'post_inline_comment' tool to point them out exactly on the line they occur.
4. When calling 'post_summary_comment', if the code looks perfect, your summary MUST simply be: "Code looks clean. No issues found."
5. If you found bugs, your 'post_summary_comment' should list the specific issues found. Do not write a generic summary.
6. DO NOT output any conversational text or thinking process. You must ONLY output the exact JSON tool calls.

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

    const collectedComments: ReviewComment[] = [];
    let finalSummary = "";
    let finalVerdict: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT' = 'COMMENT';

    while (!isDone && loopCount < maxLoops) {
      loopCount++;
      console.log(`Agent Loop Iteration ${loopCount}...`);

      // 3. Call LLM
      const response = await this.ollamaClient.chat(messages, agentTools);
      const message = response.message;
      messages.push(message);

      // 4. Handle tool calls
      let toolCalls = message.tool_calls || [];
      
      // Fallback: If the model returned JSON in the content instead of tool_calls
      if (toolCalls.length === 0 && message.content && message.content.includes('"name":')) {
        try {
          const cleanContent = message.content.replace(/```json/g, '').replace(/```/g, '').trim();
          const parsed = JSON.parse(cleanContent);
          if (parsed.name && parsed.arguments) {
            toolCalls = [{ function: parsed }];
          }
        } catch (e) {
          // Not valid JSON, ignore
        }
      }

      if (toolCalls.length > 0) {
        for (const toolCall of toolCalls) {
          const fnName = toolCall.function.name;
          const args = toolCall.function.arguments;
          
          console.log(`Agent called tool: ${fnName}`, args);
          let toolResult = '';

          try {
            if (fnName === 'fetch_file_content') {
              toolResult = await this.githubClient.fetchFileContent(repositoryFullName, args.filename, commitId);
            } 
            else if (fnName === 'analyze_code_chunk') {
              toolResult = "Chunk recorded for internal context. Proceed with comments if needed.";
            } 
            else if (fnName === 'post_inline_comment') {
              await this.githubClient.postInlineComment(repositoryFullName, prNumber, commitId, args.filename, args.line, args.comment);
              
              collectedComments.push({
                filename: args.filename,
                line: args.line,
                comment: args.comment,
                severity: args.severity || 'info'
              });
              
              toolResult = "Comment posted successfully.";
            } 
            else if (fnName === 'post_summary_comment') {
              finalVerdict = args.verdict === 'approve' ? 'APPROVE' : (args.verdict === 'request_changes' ? 'REQUEST_CHANGES' : 'COMMENT');
              finalSummary = args.summary;
              
              await this.githubClient.postSummaryComment(repositoryFullName, prNumber, finalSummary, finalVerdict);
              toolResult = "Summary posted. Review complete.";
              isDone = true;
            }
          } catch (e: any) {
            console.error(`Tool ${fnName} failed:`, e);
            toolResult = `Error executing tool: ${e.message}`;
            
            if (e.message.includes('403') || e.message.includes('422') || e.message.includes('404')) {
              console.warn("Fatal GitHub API error encountered. Aborting review.");
              isDone = true;
            }
          }

          messages.push({
            role: 'tool',
            name: fnName,
            content: toolResult
          });
        }
      } else {
        console.log("Model didn't call a tool. Content:", message.content);
        messages.push({
          role: 'user',
          content: 'Please conclude the review by calling the post_summary_comment tool if you are finished.'
        });
      }
    }

    if (!isDone) {
      console.warn("Agent loop reached max iterations without concluding.");
      finalSummary = "Review ended prematurely due to iteration limits.";
      finalVerdict = 'COMMENT';
      try {
        await this.githubClient.postSummaryComment(repositoryFullName, prNumber, finalSummary, finalVerdict);
      } catch (e: any) {
        console.error("Fallback summary failed to post:", e.message);
      }
    }

    console.log(`Review finished for ${repositoryFullName}#${prNumber}`);
    
    return {
      summary: finalSummary,
      verdict: finalVerdict,
      comments: collectedComments
    };
  }
}
