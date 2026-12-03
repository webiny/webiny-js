import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    UserEmailTakenError,
    UserNotAuthorizedError,
    UserNotFoundError,
    UserPersistenceError,
    UserValidationError
} from "~/domain/adminUser/errors.js";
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
    gateway: GatewayError;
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
