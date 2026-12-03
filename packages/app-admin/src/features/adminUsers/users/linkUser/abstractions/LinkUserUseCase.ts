import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ILinkUserGatewayParams, ILinkUserGatewayResult } from "./LinkUserGateway.js";
import type {
    UserEmailTakenError,
    UserNotAuthorizedError,
    UserNotFoundError,
    UserPersistenceError,
    UserValidationError
} from "~/domain/adminUser/errors.js";

export type ILinkUserUseCaseParams = ILinkUserGatewayParams;
export type ILinkUserUseCaseResult = ILinkUserGatewayResult;

export interface ILinkUserErrors {
    emailTaken: UserEmailTakenError;
    notFound: UserNotFoundError;
    validation: UserValidationError;
    notAuthorized: UserNotAuthorizedError;
    persistence: UserPersistenceError;
    gateway: GatewayError;
}

type UseCaseError = ILinkUserErrors[keyof ILinkUserErrors];

/**
 * Gives a person whose account exists in another tenant access to the current tenant.
 */
export interface ILinkUserUseCase {
    execute(params: ILinkUserUseCaseParams): Promise<Result<ILinkUserUseCaseResult, UseCaseError>>;
}

export const LinkUserUseCase = createAbstraction<ILinkUserUseCase>("LinkUserUseCase");

export namespace LinkUserUseCase {
    export type Interface = ILinkUserUseCase;
    export type Params = ILinkUserUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ILinkUserUseCaseResult, UseCaseError>>;
}
