import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { BackgroundTaskNotAuthorizedError } from "~/admin/domain/errors.js";
import type { Task } from "~/admin/shared/types.js";

export interface IListTasksInput {
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
    search?: string;
}

export interface IListTasksMeta {
    cursor: string | null;
    hasMoreItems: boolean;
    totalCount: number;
}

export interface IListTasksOutput {
    items: Task[];
    meta: IListTasksMeta;
}

// Use Case

export interface IListTasksErrors {
    notAuthorized: BackgroundTaskNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListTasksErrors[keyof IListTasksErrors];

export interface IListTasksUseCase {
    execute(input: IListTasksInput): Promise<Result<IListTasksOutput, UseCaseError>>;
}

export const ListTasksUseCase = createAbstraction<IListTasksUseCase>("ListTasksUseCase");

export namespace ListTasksUseCase {
    export type Interface = IListTasksUseCase;
    export type Params = IListTasksInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListTasksOutput, UseCaseError>>;
}

// Gateway

export interface IListTasksGateway {
    execute(input: IListTasksInput): Promise<IListTasksOutput>;
}

export const ListTasksGateway = createAbstraction<IListTasksGateway>("ListTasksGateway");

export namespace ListTasksGateway {
    export type Interface = IListTasksGateway;
    export type Params = IListTasksInput;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListTasksOutput>;
}
