import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    UserEmailTakenError,
    UserNotFoundError,
    UserPersistenceError,
    UserValidationError
} from "~/domain/adminUser/errors.js";
import type { IUpdateCurrentUserGatewayParams } from "./UpdateCurrentUserGateway.js";
import type { IUpdateCurrentUserGatewayResult } from "./UpdateCurrentUserGateway.js";

export type IUpdateCurrentUserUseCaseParams = IUpdateCurrentUserGatewayParams;
export type IUpdateCurrentUserUseCaseResult = IUpdateCurrentUserGatewayResult;

export interface IUpdateCurrentUserErrors {
    notFound: UserNotFoundError;
    emailTaken: UserEmailTakenError;
    validation: UserValidationError;
    persistence: UserPersistenceError;
    gateway: GatewayError;
}

type UseCaseError = IUpdateCurrentUserErrors[keyof IUpdateCurrentUserErrors];

export interface IUpdateCurrentUserUseCase {
    execute(
        params: IUpdateCurrentUserUseCaseParams
    ): Promise<Result<IUpdateCurrentUserUseCaseResult, UseCaseError>>;
}

export const UpdateCurrentUserUseCase = createAbstraction<IUpdateCurrentUserUseCase>(
    "AdminUsers/UpdateCurrentUserUseCase"
);

export namespace UpdateCurrentUserUseCase {
    export type Interface = IUpdateCurrentUserUseCase;
    export type Params = IUpdateCurrentUserUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IUpdateCurrentUserUseCaseResult, UseCaseError>>;
}
