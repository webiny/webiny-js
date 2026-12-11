import { createAbstraction } from "@webiny/feature/api";
import type { Actor } from "@webiny/api-workflows/domain/review/types.js";
import type { ReviewData } from "@webiny/api-workflows/domain/review/types.js";
import type { ActivityReviewAction } from "~/api/domain/types.js";

export interface IRecordReviewActivityParams {
    /** The review as it was saved with the fact. */
    review: ReviewData;
    /** Who acted, as the fact names them: a user, or an AI or automation step. */
    actor: Actor;
    action: ActivityReviewAction;
    /** The step the action concerned. Omitted for an action about the whole review. */
    stepId?: string;
    /**
     * The actor's comment, for an action that takes one. Read only to record whether one was left;
     * never stored and never passed on.
     */
    comment?: string | null;
}

/**
 * Records one review fact against the entry under review: who acted, on which step, and whether
 * they left a comment.
 *
 * Never throws and never rejects. The workflows app publishes a save's facts one at a time and a
 * throwing handler stops the facts after it, so a failure here would cost other subscribers their
 * events. `record` swallows every failure after logging it.
 */
export interface IReviewActivityRecorder {
    record(params: IRecordReviewActivityParams): Promise<void>;
}

export const ReviewActivityRecorder = createAbstraction<IReviewActivityRecorder>(
    "ActivityLog/ReviewActivityRecorder"
);

export namespace ReviewActivityRecorder {
    export type Interface = IReviewActivityRecorder;
    export type Params = IRecordReviewActivityParams;
}
