import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { RedirectBeforeMoveEventHandler } from "./abstractions.js";
import { RedirectAfterMoveEventHandler } from "./abstractions.js";
import type { RedirectBeforeMovePayload } from "./abstractions.js";
import type { RedirectAfterMovePayload } from "./abstractions.js";

// RedirectBeforeMove Event
export class RedirectBeforeMoveEvent extends DomainEvent<RedirectBeforeMovePayload> {
    eventType = "redirect.beforeMove" as const;

    getHandlerAbstraction() {
        return RedirectBeforeMoveEventHandler;
    }
}

// RedirectAfterMove Event
export class RedirectAfterMoveEvent extends DomainEvent<RedirectAfterMovePayload> {
    eventType = "redirect.afterMove" as const;

    getHandlerAbstraction() {
        return RedirectAfterMoveEventHandler;
    }
}
