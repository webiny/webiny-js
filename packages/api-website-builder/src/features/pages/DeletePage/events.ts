import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { PageBeforeDeleteEventHandler } from "./abstractions.js";
import { PageAfterDeleteEventHandler } from "./abstractions.js";
import type { PageBeforeDeletePayload } from "./abstractions.js";
import type { PageAfterDeletePayload } from "./abstractions.js";

// PageBeforeDelete Event
export class PageBeforeDeleteEvent extends DomainEvent<PageBeforeDeletePayload> {
    eventType = "page.beforeDelete" as const;

    getHandlerAbstraction() {
        return PageBeforeDeleteEventHandler;
    }
}

// PageAfterDelete Event
export class PageAfterDeleteEvent extends DomainEvent<PageAfterDeletePayload> {
    eventType = "page.afterDelete" as const;

    getHandlerAbstraction() {
        return PageAfterDeleteEventHandler;
    }
}
