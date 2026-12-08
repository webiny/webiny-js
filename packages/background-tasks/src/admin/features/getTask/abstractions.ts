import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { BackgroundTaskNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TaskNotFoundError } from "~/admin/domain/errors.js";
import type { Task } from "~/admin/shared/types.js";

// Use Case

export interface IGetTaskErrors {
    notFound: TaskNotFoundError;
    notAuthorized: BackgroundTaskNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetTaskErrors[keyof IGetTaskErrors];

export interface IGetTaskUseCase {
    execute(id: string): Promise<Result<Task, UseCaseError>>;
}

export const GetTaskUseCase = createAbstraction<IGetTaskUseCase>("GetTaskUseCase");

export namespace GetTaskUseCase {
    export type Interface = IGetTaskUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Task, UseCaseError>>;
}

// Gateway

export interface IGetTaskGateway {
    /** Resolves to `null` when the API returns no task and no error. */
    execute(id: string): Promise<Task | null>;
}

export const GetTaskGateway = createAbstraction<IGetTaskGateway>("GetTaskGateway");

export namespace GetTaskGateway {
    export type Interface = IGetTaskGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Task | null>;
}
