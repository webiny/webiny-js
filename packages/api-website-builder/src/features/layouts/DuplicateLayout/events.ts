import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { LayoutAfterDuplicateEventHandler } from "./abstractions.js";
import { LayoutBeforeDuplicateEventHandler } from "./abstractions.js";
import type { LayoutAfterDuplicatePayload } from "./abstractions.js";
import type { LayoutBeforeDuplicatePayload } from "./abstractions.js";

// LayoutBeforeDuplicate Event
export class LayoutBeforeDuplicateEvent extends DomainEvent<LayoutBeforeDuplicatePayload> {
    eventType = "layout.beforeDuplicate" as const;

    getHandlerAbstraction() {
        return LayoutBeforeDuplicateEventHandler;
    }
}

// LayoutAfterDuplicate Event
export class LayoutAfterDuplicateEvent extends DomainEvent<LayoutAfterDuplicatePayload> {
    eventType = "layout.afterDuplicate" as const;

    getHandlerAbstraction() {
        return LayoutAfterDuplicateEventHandler;
    }
}
