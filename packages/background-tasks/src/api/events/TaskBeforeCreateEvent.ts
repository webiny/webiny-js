import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { TaskBeforeCreateEventHandler } from "./abstractions.js";
import { TaskBeforeCreatePayload } from "./abstractions.js";

export class TaskBeforeCreateEvent extends DomainEvent<TaskBeforeCreatePayload> {
    eventType = "task.beforeCreate" as const;

    getHandlerAbstraction() {
        return TaskBeforeCreateEventHandler;
    }
}
