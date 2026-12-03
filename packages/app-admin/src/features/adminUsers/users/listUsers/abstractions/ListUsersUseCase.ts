import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { UserNotAuthorizedError } from "~/domain/adminUser/errors.js";
import type { IListUsersGatewayResult } from "./ListUsersGateway.js";

export type IListUsersUseCaseResult = IListUsersGatewayResult;

export interface IListUsersErrors {
    notAuthorized: UserNotAuthorizedError;
    gateway: GatewayError;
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
