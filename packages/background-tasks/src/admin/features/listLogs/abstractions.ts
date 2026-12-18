import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { BackgroundTaskNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TaskLog } from "~/admin/shared/types.js";

export interface IListLogsInput {
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
}

export interface IListLogsMeta {
    cursor: string | null;
    hasMoreItems: boolean;
    totalCount: number;
}

export interface IListLogsOutput {
    items: TaskLog[];
    meta: IListLogsMeta;
}

// Use Case

export interface IListLogsErrors {
    notAuthorized: BackgroundTaskNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListLogsErrors[keyof IListLogsErrors];

export interface IListLogsUseCase {
    execute(input: IListLogsInput): Promise<Result<IListLogsOutput, UseCaseError>>;
}

export const ListLogsUseCase = createAbstraction<IListLogsUseCase>("ListLogsUseCase");

export namespace ListLogsUseCase {
    export type Interface = IListLogsUseCase;
    export type Params = IListLogsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListLogsOutput, UseCaseError>>;
}

// Gateway

export interface IListLogsGateway {
    execute(input: IListLogsInput): Promise<IListLogsOutput>;
}

export const ListLogsGateway = createAbstraction<IListLogsGateway>("ListLogsGateway");

export namespace ListLogsGateway {
    export type Interface = IListLogsGateway;
    export type Params = IListLogsInput;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListLogsOutput>;
}
