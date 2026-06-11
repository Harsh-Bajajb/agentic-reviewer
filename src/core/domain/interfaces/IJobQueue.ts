export interface JobPayload {
  pullRequestNumber: number;
  repositoryFullName: string;
  installationId?: number; // For GitHub Apps if used
}

export interface IJobQueue {
  enqueue(payload: JobPayload, jobId?: string): Promise<string>; // Returns job ID
  process(handler: (payload: JobPayload, jobId: string) => Promise<void>): void;
  // Methods for scaling can be added here (e.g. pause, resume, getActiveCount)
}
