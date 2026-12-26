import type { SystemWorkflowValue } from "~/admin/review/domain/types.js";

export interface ReviewCacheRef {
    namespace: string;
    targetId: string;
    targetRevisionId: string;
}

export interface IReviewCacheWriter {
    canHandle(namespace: string): boolean;
    write(ref: ReviewCacheRef, workflow: SystemWorkflowValue | null): void;
}
