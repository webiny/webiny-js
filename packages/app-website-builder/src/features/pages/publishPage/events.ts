import { BaseEvent } from "@webiny/app/features/eventPublisher/index.js";
import {
    PageAfterPublishFailedEventHandler,
    type PageAfterPublishFailedEventPayload
} from "./abstractions.js";

/**
 * Published by `PublishPageUseCase` when publishing a single page fails, wherever core's UI publishes
 * it (the page editor, the page list, revision history). Webiny still shows its own toast; a handler
 * can react on top of it, for example by opening its own dialog.
 *
 * Bulk publishing does not publish this event. A handler that throws is logged and changes nothing
 * about the use case's `Result`.
 */
export class PageAfterPublishFailedEvent extends BaseEvent<PageAfterPublishFailedEventPayload> {
    readonly eventType = "page.afterPublishFailed" as const;

    getHandlerAbstraction() {
        return PageAfterPublishFailedEventHandler;
    }
}
