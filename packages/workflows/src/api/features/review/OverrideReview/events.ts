import { createAbstraction } from "@webiny/feature/api";
import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { ReviewOverriddenFact } from "~/api/domain/review/facts.js";
import type { ReviewEventPayload } from "../shared/events.js";

/**
 * ReviewOverriddenEvent - published after the review is saved.
 */
export class ReviewOverriddenEvent extends DomainEvent<ReviewEventPayload<ReviewOverriddenFact>> {
    eventType = "Workflows/Review/Overridden" as const;

    getHandlerAbstraction() {
        return ReviewOverriddenEventHandler;
    }
}

export const ReviewOverriddenEventHandler = createAbstraction<IEventHandler<ReviewOverriddenEvent>>(
    "ReviewOverriddenEventHandler"
);

export namespace ReviewOverriddenEventHandler {
    export type Interface = IEventHandler<ReviewOverriddenEvent>;
    export type Event = ReviewOverriddenEvent;
}
