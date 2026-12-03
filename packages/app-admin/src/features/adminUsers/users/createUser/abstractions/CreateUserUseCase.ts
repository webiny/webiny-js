import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ICreateUserGatewayResult } from "./CreateUserGateway.js";
import type {
    UserAccountInOtherTenantError,
    UserEmailTakenError,
    UserNotAuthorizedError,
    UserPersistenceError,
    UserValidationError
} from "~/domain/adminUser/errors.js";

export type ICreateUserUseCaseResult = ICreateUserGatewayResult;

export interface ICreateUserUseCaseParams {
    data: Record<string, any>;
}

export interface ICreateUserErrors {
    emailTaken: UserEmailTakenError;
    accountInOtherTenant: UserAccountInOtherTenantError;
    validation: UserValidationError;
    notAuthorized: UserNotAuthorizedError;
    persistence: UserPersistenceError;
    gateway: GatewayError;
}

type UseCaseError = ICreateUserErrors[keyof ICreateUserErrors];

export interface ICreateUserUseCase {
    execute(
        params: ICreateUserUseCaseParams
    ): Promise<Result<ICreateUserUseCaseResult, UseCaseError>>;
}

export const CreateUserUseCase = createAbstraction<ICreateUserUseCase>("CreateUserUseCase");

export namespace CreateUserUseCase {
    export type Interface = ICreateUserUseCase;
    export type Params = ICreateUserUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ICreateUserUseCaseResult, UseCaseError>>;
}
