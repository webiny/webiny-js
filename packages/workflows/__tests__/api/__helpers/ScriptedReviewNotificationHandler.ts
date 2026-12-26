import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";

export interface HandledFact {
    handler: string;
    reviewId: string;
    stepId: string;
}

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
