import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { TaskBeforeUpdateEventHandler } from "./abstractions.js";
import { TaskBeforeUpdatePayload } from "./abstractions.js";

export class TaskBeforeUpdateEvent extends DomainEvent<TaskBeforeUpdatePayload> {
    eventType = "task.beforeUpdate" as const;

    getHandlerAbstraction() {
        return TaskBeforeUpdateEventHandler;
    }
}
