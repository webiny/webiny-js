import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { UserEmailTakenError } from "~/domain/adminUser/errors.js";
import type { UserNotAuthorizedError } from "~/domain/adminUser/errors.js";
import type { UserNotFoundError } from "~/domain/adminUser/errors.js";
import type { UserPersistenceError } from "~/domain/adminUser/errors.js";
import type { UserValidationError } from "~/domain/adminUser/errors.js";
import type { IUpdateUserGatewayResult } from "./UpdateUserGateway.js";

export type IUpdateUserUseCaseResult = IUpdateUserGatewayResult;

export interface IUpdateUserUseCaseParams {
    id: string;
    data: Record<string, any>;
}

export interface IUpdateUserErrors {
    notFound: UserNotFoundError;
    emailTaken: UserEmailTakenError;
    validation: UserValidationError;
    notAuthorized: UserNotAuthorizedError;
    persistence: UserPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUpdateUserErrors[keyof IUpdateUserErrors];

export interface IUpdateUserUseCase {
    execute(
        params: IUpdateUserUseCaseParams
    ): Promise<Result<IUpdateUserUseCaseResult, UseCaseError>>;
}

export const UpdateUserUseCase = createAbstraction<IUpdateUserUseCase>("UpdateUserUseCase");

export namespace UpdateUserUseCase {
    export type Interface = IUpdateUserUseCase;
    export type Params = IUpdateUserUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IUpdateUserUseCaseResult, UseCaseError>>;
}
