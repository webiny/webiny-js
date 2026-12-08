import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { PageBeforeCreateRevisionFromEventHandler } from "./abstractions.js";
import { PageAfterCreateRevisionFromEventHandler } from "./abstractions.js";
import type { PageBeforeCreateRevisionFromPayload } from "./abstractions.js";
import type { PageAfterCreateRevisionFromPayload } from "./abstractions.js";

// PageBeforeCreateRevisionFrom Event
export class PageBeforeCreateRevisionFromEvent extends DomainEvent<PageBeforeCreateRevisionFromPayload> {
    eventType = "page.beforeCreateRevisionFrom" as const;

    getHandlerAbstraction() {
        return PageBeforeCreateRevisionFromEventHandler;
    }
}

// PageAfterCreateRevisionFrom Event
export class PageAfterCreateRevisionFromEvent extends DomainEvent<PageAfterCreateRevisionFromPayload> {
    eventType = "page.afterCreateRevisionFrom" as const;

    getHandlerAbstraction() {
        return PageAfterCreateRevisionFromEventHandler;
    }
}
