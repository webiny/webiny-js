import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";

export interface HandledFact {
    handler: string;
    reviewId: string;
    stepId: string;
}

/**
 * Handles `overridden` facts, which no engine handler handles, and records who handled what into
 * `log`. With `throws` it rejects, which a real handler never does, to prove the task survives it.
 */
export class ScriptedReviewNotificationHandler implements ReviewNotificationHandler.Interface {
    public constructor(
        private name: string,
        private log: HandledFact[],
        private throws = false
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "overridden";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "overridden") {
            return;
        }
        this.log.push({ handler: this.name, reviewId: review.id, stepId: fact.stepId });
        if (this.throws) {
            throw new Error("The handler crashed.");
        }
    }
}
