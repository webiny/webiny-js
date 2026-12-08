import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { TaskAfterUpdateEventHandler } from "./abstractions.js";
import { TaskAfterUpdatePayload } from "./abstractions.js";

export class TaskAfterUpdateEvent extends DomainEvent<TaskAfterUpdatePayload> {
    eventType = "task.afterUpdate" as const;

    getHandlerAbstraction() {
        return TaskAfterUpdateEventHandler;
    }
}
