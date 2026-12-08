import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { RedirectBeforeDeleteEventHandler } from "./abstractions.js";
import { RedirectAfterDeleteEventHandler } from "./abstractions.js";
import type { RedirectBeforeDeletePayload } from "./abstractions.js";
import type { RedirectAfterDeletePayload } from "./abstractions.js";

// RedirectBeforeDelete Event
export class RedirectBeforeDeleteEvent extends DomainEvent<RedirectBeforeDeletePayload> {
    eventType = "redirect.beforeDelete" as const;

    getHandlerAbstraction() {
        return RedirectBeforeDeleteEventHandler;
    }
}

// RedirectAfterDelete Event
export class RedirectAfterDeleteEvent extends DomainEvent<RedirectAfterDeletePayload> {
    eventType = "redirect.afterDelete" as const;

    getHandlerAbstraction() {
        return RedirectAfterDeleteEventHandler;
    }
}
