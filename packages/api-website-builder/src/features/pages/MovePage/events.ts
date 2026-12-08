import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { PageBeforeMoveEventHandler } from "./abstractions.js";
import { PageAfterMoveEventHandler } from "./abstractions.js";
import type { PageBeforeMovePayload } from "./abstractions.js";
import type { PageAfterMovePayload } from "./abstractions.js";

// PageBeforeMove Event
export class PageBeforeMoveEvent extends DomainEvent<PageBeforeMovePayload> {
    eventType = "page.beforeMove" as const;

    getHandlerAbstraction() {
        return PageBeforeMoveEventHandler;
    }
}

// PageAfterMove Event
export class PageAfterMoveEvent extends DomainEvent<PageAfterMovePayload> {
    eventType = "page.afterMove" as const;

    getHandlerAbstraction() {
        return PageAfterMoveEventHandler;
    }
}
