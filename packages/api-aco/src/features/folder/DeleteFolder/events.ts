import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { FolderBeforeDeleteEventHandler } from "./abstractions.js";
import { FolderAfterDeleteEventHandler } from "./abstractions.js";
import type { FolderBeforeDeletePayload } from "./abstractions.js";
import type { FolderAfterDeletePayload } from "./abstractions.js";

// FolderBeforeDelete Event
export class FolderBeforeDeleteEvent extends DomainEvent<FolderBeforeDeletePayload> {
    eventType = "folder.beforeDelete" as const;

    getHandlerAbstraction() {
        return FolderBeforeDeleteEventHandler;
    }
}

// FolderAfterDelete Event
export class FolderAfterDeleteEvent extends DomainEvent<FolderAfterDeletePayload> {
    eventType = "folder.afterDelete" as const;

    getHandlerAbstraction() {
        return FolderAfterDeleteEventHandler;
    }
}
