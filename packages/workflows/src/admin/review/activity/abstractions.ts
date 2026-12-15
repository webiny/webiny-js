import { createAbstraction } from "@webiny/feature/admin";

export type ReviewActivitySource = "own" | "remote";

export interface ReviewActivitySignal {
    namespace: string;
    source: ReviewActivitySource;
    reviewId: string | null;
    targetRevisionId: string | null;
}

export type ReviewActivityListener = (signal: ReviewActivitySignal) => void;

export interface IReviewActivity {
    subscribe(namespaces: string[], listener: ReviewActivityListener): () => void;
    subscribeAll(listener: ReviewActivityListener): () => void;
    notify(signal: ReviewActivitySignal): void;
}

export const ReviewActivity = createAbstraction<IReviewActivity>("Workflows/ReviewActivity");

export namespace ReviewActivity {
    export type Interface = IReviewActivity;
    export type Signal = ReviewActivitySignal;
    export type Listener = ReviewActivityListener;
}
