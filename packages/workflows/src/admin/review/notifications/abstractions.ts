import { createAbstraction } from "@webiny/feature/admin";

export type WorkflowsNotificationEvent =
    | "poolReached"
    | "assigned"
    | "reassigned"
    | "takenOver"
    | "approved"
    | "rejected"
    | "failed"
    | "cancelled";

export type WorkflowsNotificationLink = "content" | "reviewDetails";

export interface WorkflowsNotificationData {
    event: WorkflowsNotificationEvent;
    reviewId: string;
    stepId: string | null;
    namespace: string;
    targetId: string;
    targetRevisionId: string;
    title: string;
    body: string;
    link?: WorkflowsNotificationLink;
    linkLabel?: string;
}

export type WorkflowReviewChangedKind =
    | "requested"
    | "stepStarted"
    | "stepApproved"
    | "stepRestarted";

export interface WorkflowReviewChangedData {
    kind: WorkflowReviewChangedKind;
    reviewId: string;
    stepId: string | null;
    namespace: string;
    targetId: string;
    targetRevisionId: string;
}

export interface HandleReviewNotificationParams {
    data: WorkflowsNotificationData;
    url: string | null;
}

export interface IReviewNotificationService {
    handle(params: HandleReviewNotificationParams): void;
}

export const ReviewNotificationService = createAbstraction<IReviewNotificationService>(
    "Workflows/ReviewNotificationService"
);

export namespace ReviewNotificationService {
    export type Interface = IReviewNotificationService;
    export type Params = HandleReviewNotificationParams;
}
