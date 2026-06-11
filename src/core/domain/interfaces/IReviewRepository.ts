export interface ReviewJob {
  id: string;
  pullRequestNumber: number;
  repositoryFullName: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewComment {
  id: string;
  jobId: string;
  filename: string;
  line: number;
  comment: string;
  severity: 'info' | 'warning' | 'error';
  createdAt: Date;
}

export interface IReviewRepository {
  createJob(job: Omit<ReviewJob, 'createdAt' | 'updatedAt'>): Promise<ReviewJob>;
  getJob(id: string): Promise<ReviewJob | null>;
  updateJobStatus(id: string, status: ReviewJob['status']): Promise<void>;
  
  addComment(comment: Omit<ReviewComment, 'createdAt'>): Promise<ReviewComment>;
  getCommentsForJob(jobId: string): Promise<ReviewComment[]>;
}
