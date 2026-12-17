import { createAbstraction } from "@webiny/feature/api";
import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { Workflow } from "~/api/domain/workflow/types.js";

export interface WorkflowBeforeDeletePayload {
    workflow: Workflow;
    actor: Actor;
}

export interface WorkflowAfterDeletePayload {
    workflow: Workflow;
    actor: Actor;
}

export class WorkflowBeforeDeleteEvent extends DomainEvent<WorkflowBeforeDeletePayload> {
    eventType = "Workflows/Workflow/BeforeDelete" as const;

    getHandlerAbstraction() {
        return WorkflowBeforeDeleteEventHandler;
    }
}

export const WorkflowBeforeDeleteEventHandler = createAbstraction<
    IEventHandler<WorkflowBeforeDeleteEvent>
>("WorkflowBeforeDeleteEventHandler");

export namespace WorkflowBeforeDeleteEventHandler {
    export type Interface = IEventHandler<WorkflowBeforeDeleteEvent>;
    export type Event = WorkflowBeforeDeleteEvent;
}

export class WorkflowAfterDeleteEvent extends DomainEvent<WorkflowAfterDeletePayload> {
    eventType = "Workflows/Workflow/AfterDelete" as const;

    getHandlerAbstraction() {
        return WorkflowAfterDeleteEventHandler;
    }
}

export const WorkflowAfterDeleteEventHandler = createAbstraction<
    IEventHandler<WorkflowAfterDeleteEvent>
>("WorkflowAfterDeleteEventHandler");

export namespace WorkflowAfterDeleteEventHandler {
    export type Interface = IEventHandler<WorkflowAfterDeleteEvent>;
    export type Event = WorkflowAfterDeleteEvent;
}
