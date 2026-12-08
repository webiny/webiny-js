import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { FolderBeforeUpdateEventHandler } from "./abstractions.js";
import { FolderAfterUpdateEventHandler } from "./abstractions.js";
import type { FolderBeforeUpdatePayload } from "./abstractions.js";
import type { FolderAfterUpdatePayload } from "./abstractions.js";

// FolderBeforeUpdate Event
export class FolderBeforeUpdateEvent extends DomainEvent<FolderBeforeUpdatePayload> {
    eventType = "folder.beforeUpdate" as const;

    getHandlerAbstraction() {
        return FolderBeforeUpdateEventHandler;
    }
}

// FolderAfterUpdate Event
export class FolderAfterUpdateEvent extends DomainEvent<FolderAfterUpdatePayload> {
    eventType = "folder.afterUpdate" as const;

    getHandlerAbstraction() {
        return FolderAfterUpdateEventHandler;
    }
}
