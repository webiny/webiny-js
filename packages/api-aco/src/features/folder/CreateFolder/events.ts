import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { FolderBeforeCreateEventHandler } from "./abstractions.js";
import { FolderAfterCreateEventHandler } from "./abstractions.js";
import type { FolderBeforeCreatePayload } from "./abstractions.js";
import type { FolderAfterCreatePayload } from "./abstractions.js";

// FolderBeforeCreate Event
export class FolderBeforeCreateEvent extends DomainEvent<FolderBeforeCreatePayload> {
    eventType = "folder.beforeCreate" as const;

    getHandlerAbstraction() {
        return FolderBeforeCreateEventHandler;
    }
}

// FolderAfterCreate Event
export class FolderAfterCreateEvent extends DomainEvent<FolderAfterCreatePayload> {
    eventType = "folder.afterCreate" as const;

    getHandlerAbstraction() {
        return FolderAfterCreateEventHandler;
    }
}
