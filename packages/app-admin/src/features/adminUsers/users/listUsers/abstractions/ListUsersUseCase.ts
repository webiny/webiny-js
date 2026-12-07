import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { UserNotAuthorizedError } from "~/domain/adminUser/errors.js";
import type { IListUsersGatewayResult } from "./ListUsersGateway.js";

export type IListUsersUseCaseResult = IListUsersGatewayResult;

export interface IListUsersErrors {
    notAuthorized: UserNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListUsersErrors[keyof IListUsersErrors];

export interface IListUsersUseCase {
    execute(): Promise<Result<IListUsersUseCaseResult[], UseCaseError>>;
}

export const ListUsersUseCase = createAbstraction<IListUsersUseCase>("ListUsersUseCase");

export namespace ListUsersUseCase {
    export type Interface = IListUsersUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListUsersUseCaseResult[], UseCaseError>>;
}
