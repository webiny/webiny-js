import { createAbstraction } from "@webiny/feature/api";
import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { Workflow } from "~/api/domain/workflow/types.js";
import type { WorkflowValues } from "~/api/domain/workflow/types.js";

export interface WorkflowBeforeCreatePayload {
    workflow: WorkflowValues;
    actor: Actor;
}

export interface WorkflowAfterCreatePayload {
    workflow: Workflow;
    actor: Actor;
}

export interface WorkflowBeforeUpdatePayload {
    original: Workflow;
    workflow: WorkflowValues;
    actor: Actor;
}

export interface WorkflowAfterUpdatePayload {
    original: Workflow;
    workflow: Workflow;
    actor: Actor;
}

export class WorkflowBeforeCreateEvent extends DomainEvent<WorkflowBeforeCreatePayload> {
    eventType = "Workflows/Workflow/BeforeCreate" as const;

    getHandlerAbstraction() {
        return WorkflowBeforeCreateEventHandler;
    }
}

export const WorkflowBeforeCreateEventHandler = createAbstraction<
    IEventHandler<WorkflowBeforeCreateEvent>
>("WorkflowBeforeCreateEventHandler");

export namespace WorkflowBeforeCreateEventHandler {
    export type Interface = IEventHandler<WorkflowBeforeCreateEvent>;
    export type Event = WorkflowBeforeCreateEvent;
}

export class WorkflowAfterCreateEvent extends DomainEvent<WorkflowAfterCreatePayload> {
    eventType = "Workflows/Workflow/AfterCreate" as const;

    getHandlerAbstraction() {
        return WorkflowAfterCreateEventHandler;
    }
}

export const WorkflowAfterCreateEventHandler = createAbstraction<
    IEventHandler<WorkflowAfterCreateEvent>
>("WorkflowAfterCreateEventHandler");

export namespace WorkflowAfterCreateEventHandler {
    export type Interface = IEventHandler<WorkflowAfterCreateEvent>;
    export type Event = WorkflowAfterCreateEvent;
}

export class WorkflowBeforeUpdateEvent extends DomainEvent<WorkflowBeforeUpdatePayload> {
    eventType = "Workflows/Workflow/BeforeUpdate" as const;

    getHandlerAbstraction() {
        return WorkflowBeforeUpdateEventHandler;
    }
}

export const WorkflowBeforeUpdateEventHandler = createAbstraction<
    IEventHandler<WorkflowBeforeUpdateEvent>
>("WorkflowBeforeUpdateEventHandler");

export namespace WorkflowBeforeUpdateEventHandler {
    export type Interface = IEventHandler<WorkflowBeforeUpdateEvent>;
    export type Event = WorkflowBeforeUpdateEvent;
}

export class WorkflowAfterUpdateEvent extends DomainEvent<WorkflowAfterUpdatePayload> {
    eventType = "Workflows/Workflow/AfterUpdate" as const;

    getHandlerAbstraction() {
        return WorkflowAfterUpdateEventHandler;
    }
}

export const WorkflowAfterUpdateEventHandler = createAbstraction<
    IEventHandler<WorkflowAfterUpdateEvent>
>("WorkflowAfterUpdateEventHandler");

export namespace WorkflowAfterUpdateEventHandler {
    export type Interface = IEventHandler<WorkflowAfterUpdateEvent>;
    export type Event = WorkflowAfterUpdateEvent;
}
