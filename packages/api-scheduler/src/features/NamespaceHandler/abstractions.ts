import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { GenericRecord } from "@webiny/api/types.js";
import type { ScheduledActionType } from "~/shared/abstractions.js";
import { NamespaceHandlerNotFoundError } from "~/domain/errors.js";
import { NotAuthorizedError } from "~/domain/errors.js";

export interface INamespaceHandlerErrors {
    notFound: NamespaceHandlerNotFoundError;
    notAuthorized: NotAuthorizedError;
}

type NamespaceHandlerError = INamespaceHandlerErrors[keyof INamespaceHandlerErrors];
/**
 * Handling of specific app.
 */
export type NamespaceHandlerOperation = "schedule" | "cancel";

export interface INamespaceHandlerParams {
    scheduleId: string;
    targetId: string;
    actionType: ScheduledActionType;
    namespace: string;
    immediately: boolean | undefined;
    scheduleFor: Date;
    /**
     * What the handler is called for. Defaults to "schedule" when omitted.
     */
    operation?: NamespaceHandlerOperation;
}

export type INamespaceHandlerResult<T extends GenericRecord = GenericRecord> = T & {
    title: string;
    targetId: string;
    actionType: ScheduledActionType;
    namespace: string;
    scheduleId: string;
};

export interface INamespaceHandler<T extends GenericRecord = GenericRecord> {
    canHandle(namespace: string): boolean;
    execute(
        params: INamespaceHandlerParams
    ): Promise<Result<INamespaceHandlerResult<T>, NamespaceHandlerError>>;
}

/** Handle namespace-specific scheduled action logic. */
export const NamespaceHandler = createAbstraction<INamespaceHandler>("Scheduler/NamespaceHandler");

export namespace NamespaceHandler {
    export type Interface<T extends GenericRecord> = INamespaceHandler<T>;
    export type Response<T extends GenericRecord> = Promise<
        Result<INamespaceHandlerResult<T>, NamespaceHandlerError>
    >;
    export type Params = INamespaceHandlerParams;
}

/**
 * Executioner of the app handlers.
 */

export interface INamespaceHandlerExecutioner {
    execute<T extends GenericRecord = GenericRecord>(
        params: INamespaceHandlerParams
    ): Promise<Result<INamespaceHandlerResult<T>, NamespaceHandlerError>>;
}

export const NamespaceHandlerExecutioner = createAbstraction<INamespaceHandlerExecutioner>(
    "Scheduler/NamespaceHandlerExecutioner"
);

export namespace NamespaceHandlerExecutioner {
    export type Interface = INamespaceHandlerExecutioner;
    export type Response = Promise<Result<INamespaceHandlerResult, NamespaceHandlerError>>;
    export type Params = INamespaceHandlerParams;
}
