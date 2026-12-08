import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { InvalidResetCodeError } from "~/admin/domain/errors.js";
import type { WeakPasswordError } from "~/admin/domain/errors.js";

export interface IResetPasswordParams {
    email: string;
    code: string;
    password: string;
}

export interface IResetPasswordErrors {
    invalidResetCode: InvalidResetCodeError;
    weakPassword: WeakPasswordError;
    domain: DomainError;
}

type UseCaseError = IResetPasswordErrors[keyof IResetPasswordErrors];

/**
 * Sets a new password with the code that was emailed.
 */
export interface IResetPasswordUseCase {
    execute(params: IResetPasswordParams): Promise<Result<void, UseCaseError>>;
}

export const ResetPasswordUseCase = createAbstraction<IResetPasswordUseCase>(
    "SelfHostedAuth/ResetPasswordUseCase"
);

export namespace ResetPasswordUseCase {
    export type Interface = IResetPasswordUseCase;
    export type Params = IResetPasswordParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
