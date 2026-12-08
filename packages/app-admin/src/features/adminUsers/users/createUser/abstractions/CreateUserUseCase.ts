import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ICreateUserGatewayResult } from "./CreateUserGateway.js";
import type { UserAccountInOtherTenantError } from "~/domain/adminUser/errors.js";
import type { UserEmailTakenError } from "~/domain/adminUser/errors.js";
import type { UserNotAuthorizedError } from "~/domain/adminUser/errors.js";
import type { UserPersistenceError } from "~/domain/adminUser/errors.js";
import type { UserValidationError } from "~/domain/adminUser/errors.js";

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
    domain: DomainError;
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
