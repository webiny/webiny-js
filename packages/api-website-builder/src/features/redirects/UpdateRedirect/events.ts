import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { RedirectBeforeUpdateEventHandler } from "./abstractions.js";
import { RedirectAfterUpdateEventHandler } from "./abstractions.js";
import type { RedirectBeforeUpdatePayload } from "./abstractions.js";
import type { RedirectAfterUpdatePayload } from "./abstractions.js";

// RedirectBeforeUpdate Event
export class RedirectBeforeUpdateEvent extends DomainEvent<RedirectBeforeUpdatePayload> {
    eventType = "redirect.beforeUpdate" as const;

    getHandlerAbstraction() {
        return RedirectBeforeUpdateEventHandler;
    }
}

// RedirectAfterUpdate Event
export class RedirectAfterUpdateEvent extends DomainEvent<RedirectAfterUpdatePayload> {
    eventType = "redirect.afterUpdate" as const;

    getHandlerAbstraction() {
        return RedirectAfterUpdateEventHandler;
    }
}
