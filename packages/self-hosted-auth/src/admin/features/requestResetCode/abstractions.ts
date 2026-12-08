import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { MailerNotConfiguredError } from "~/admin/domain/errors.js";
import type { TooManyResetRequestsError } from "~/admin/domain/errors.js";

export interface IRequestResetCodeParams {
    email: string;
}

export interface IRequestResetCodeErrors {
    mailerNotConfigured: MailerNotConfiguredError;
    tooManyRequests: TooManyResetRequestsError;
    domain: DomainError;
}

type UseCaseError = IRequestResetCodeErrors[keyof IRequestResetCodeErrors];

/**
 * Asks the API to email a password reset code. It answers the same whether or not the address has
 * an account.
 */
export interface IRequestResetCodeUseCase {
    execute(params: IRequestResetCodeParams): Promise<Result<void, UseCaseError>>;
}

export const RequestResetCodeUseCase = createAbstraction<IRequestResetCodeUseCase>(
    "SelfHostedAuth/RequestResetCodeUseCase"
);

export namespace RequestResetCodeUseCase {
    export type Interface = IRequestResetCodeUseCase;
    export type Params = IRequestResetCodeParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
