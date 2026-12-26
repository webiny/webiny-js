import { createAbstraction } from "@webiny/feature/admin";

export type ReviewToastKind =
    | "requested"
    | "started"
    | "restarted"
    | "tookOver"
    | "reassigned"
    | "approved"
    | "rejected"
    | "cancelled";

interface ReviewToastBase {
    reviewsUrl: string | null;
    contentNotUpdated?: boolean;
}

export interface StepReviewToastParams extends ReviewToastBase {
    kind: "requested" | "started" | "restarted" | "rejected";
    stepTitle: string;
    personName: null;
}

export interface ApprovedReviewToastParams extends ReviewToastBase {
    kind: "approved";
    stepTitle: string;
    personName: null;
    nextStepTitle: string | null;
}

export interface TookOverReviewToastParams extends ReviewToastBase {
    kind: "tookOver";
    stepTitle: string;
    personName: string | null;
}

export interface ReassignedReviewToastParams extends ReviewToastBase {
    kind: "reassigned";
    stepTitle: string;
    personName: string;
}

export interface CancelledReviewToastParams extends ReviewToastBase {
    kind: "cancelled";
    stepTitle: null;
    personName: null;
}

export type ReviewToastParams =
    | StepReviewToastParams
    | ApprovedReviewToastParams
    | TookOverReviewToastParams
    | ReassignedReviewToastParams
    | CancelledReviewToastParams;

export interface IReviewToasts {
    show(params: ReviewToastParams): void;
}

export const ReviewToasts = createAbstraction<IReviewToasts>("Workflows/ReviewToasts");

export namespace ReviewToasts {
    export type Interface = IReviewToasts;
    export type Params = ReviewToastParams;
}
