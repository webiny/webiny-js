import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { BackgroundTaskNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TaskAbortError } from "~/admin/domain/errors.js";
import type { TaskNotFoundError } from "~/admin/domain/errors.js";
import type { Task } from "~/admin/shared/types.js";

export interface IAbortTaskInput {
    id: string;
    message?: string;
}

// Use Case

export interface IAbortTaskErrors {
    notFound: TaskNotFoundError;
    abort: TaskAbortError;
    notAuthorized: BackgroundTaskNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IAbortTaskErrors[keyof IAbortTaskErrors];

export interface IAbortTaskUseCase {
    execute(input: IAbortTaskInput): Promise<Result<Task, UseCaseError>>;
}

export const AbortTaskUseCase = createAbstraction<IAbortTaskUseCase>("AbortTaskUseCase");

export namespace AbortTaskUseCase {
    export type Interface = IAbortTaskUseCase;
    export type Params = IAbortTaskInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Task, UseCaseError>>;
}

// Gateway

export interface IAbortTaskGateway {
    execute(input: IAbortTaskInput): Promise<Task>;
}

export const AbortTaskGateway = createAbstraction<IAbortTaskGateway>("AbortTaskGateway");

export namespace AbortTaskGateway {
    export type Interface = IAbortTaskGateway;
    export type Params = IAbortTaskInput;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<Task>;
}
