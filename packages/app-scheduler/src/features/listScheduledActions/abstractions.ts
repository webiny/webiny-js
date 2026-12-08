import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { SchedulerNotAuthorizedError } from "~/domain/errors.js";
import type { SchedulerEntry } from "~/types.js";
import type { SchedulerMetaResponse } from "~/types.js";
import type { ScheduleActionType } from "~/types.js";

export interface IListScheduledActionsExecuteParamsWhere {
    targetId?: string;
    title_contains?: string;
    title_not_contains?: string;
    type?: ScheduleActionType;
    scheduledBy?: string;
    scheduledFor?: Date;
    scheduledFor_gte?: Date;
    scheduledFor_lte?: Date;
}

export type IListScheduledActionsExecuteParamsSort = "scheduledFor_ASC" | "scheduledFor_DESC";

export interface IListScheduledActionsGatewayExecuteParams {
    namespace: string;
    where?: IListScheduledActionsExecuteParamsWhere;
    sort?: IListScheduledActionsExecuteParamsSort[];
    limit?: number;
    after?: string;
}

export interface IListScheduledActionsGatewayExecuteResponse {
    items: SchedulerEntry[];
    meta: SchedulerMetaResponse;
}

// Use Case

export type IListScheduledActionsParams = IListScheduledActionsGatewayExecuteParams;

export type IListScheduledActionsResult = IListScheduledActionsGatewayExecuteResponse;

export interface IListScheduledActionsErrors {
    notAuthorized: SchedulerNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListScheduledActionsErrors[keyof IListScheduledActionsErrors];

export interface IListScheduledActionsUseCase {
    execute(
        params: IListScheduledActionsParams
    ): Promise<Result<IListScheduledActionsResult, UseCaseError>>;
}

export const ListScheduledActionsUseCase = createAbstraction<IListScheduledActionsUseCase>(
    "Scheduler/ListScheduledActionsUseCase"
);

export namespace ListScheduledActionsUseCase {
    export type Interface = IListScheduledActionsUseCase;
    export type Params = IListScheduledActionsParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListScheduledActionsResult, UseCaseError>>;
}

// Gateway

export interface IListScheduledActionsGateway {
    execute(
        params: IListScheduledActionsGatewayExecuteParams
    ): Promise<IListScheduledActionsGatewayExecuteResponse>;
}

export const ListScheduledActionsGateway = createAbstraction<IListScheduledActionsGateway>(
    "Scheduler/ListScheduledActionsGateway"
);

export namespace ListScheduledActionsGateway {
    export type Interface = IListScheduledActionsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListScheduledActionsGatewayExecuteResponse>;
}
