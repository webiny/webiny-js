import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewViewer } from "~/api/domain/review/types.js";
import type { WorkflowsNotAuthenticatedError } from "~/api/domain/permissions/errors.js";

export interface ICurrentReviewViewer {
    getActor(): Result<Actor, WorkflowsNotAuthenticatedError>;
    get(): Promise<Result<ReviewViewer, WorkflowsNotAuthenticatedError>>;
}

export const CurrentReviewViewer = createAbstraction<ICurrentReviewViewer>("CurrentReviewViewer");

export namespace CurrentReviewViewer {
    export type Interface = ICurrentReviewViewer;
    export type ActorResult = Result<Actor, WorkflowsNotAuthenticatedError>;
    export type Return = Promise<Result<ReviewViewer, WorkflowsNotAuthenticatedError>>;
}
