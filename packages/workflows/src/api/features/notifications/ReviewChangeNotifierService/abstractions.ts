import { createAbstraction } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowReviewChangedKind } from "~/api/domain/notifications/types.js";

export interface ReviewChangeNotifyParams {
    review: ReviewData;
    stepId: string | null;
    kind: WorkflowReviewChangedKind;
    recipientIds: string[];
}

export interface IReviewChangeNotifierService {
    notify(params: ReviewChangeNotifyParams): Promise<void>;
}

export const ReviewChangeNotifierService = createAbstraction<IReviewChangeNotifierService>(
    "Workflows/ReviewChangeNotifierService"
);

export namespace ReviewChangeNotifierService {
    export type Interface = IReviewChangeNotifierService;
    export type Params = ReviewChangeNotifyParams;
}
