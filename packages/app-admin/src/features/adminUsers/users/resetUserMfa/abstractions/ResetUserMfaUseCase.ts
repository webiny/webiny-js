import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { UserNotAuthorizedError } from "~/domain/adminUser/errors.js";
import type { UserNotFoundError } from "~/domain/adminUser/errors.js";

export interface IResetUserMfaUseCaseParams {
    id: string;
}

export interface IResetUserMfaErrors {
    notFound: UserNotFoundError;
    notAuthorized: UserNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IResetUserMfaErrors[keyof IResetUserMfaErrors];

export interface IResetUserMfaUseCase {
    /** Deletes the user's TOTP software token, so they set up MFA again on their next sign-in. */
    execute(params: IResetUserMfaUseCaseParams): Promise<Result<boolean, UseCaseError>>;
}

export const ResetUserMfaUseCase = createAbstraction<IResetUserMfaUseCase>("ResetUserMfaUseCase");

export namespace ResetUserMfaUseCase {
    export type Interface = IResetUserMfaUseCase;
    export type Params = IResetUserMfaUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
