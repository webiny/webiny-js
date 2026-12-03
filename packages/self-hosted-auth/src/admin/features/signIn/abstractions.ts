import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { InvalidCredentialsError } from "~/admin/domain/errors.js";
import type { SelfHostedAuthGateway } from "~/admin/gateways/SelfHostedAuthGateway.js";

export interface ISignInParams {
    email: string;
    password: string;
}

export interface ISignInErrors {
    invalidCredentials: InvalidCredentialsError;
    gateway: GatewayError;
}

type UseCaseError = ISignInErrors[keyof ISignInErrors];

/**
 * Exchanges an email and password for a signed token. Starting the admin session with that token is
 * app-admin's `LogInUseCase`.
 */
export interface ISignInUseCase {
    execute(params: ISignInParams): Promise<Result<SelfHostedAuthGateway.Token, UseCaseError>>;
}

export const SignInUseCase = createAbstraction<ISignInUseCase>("SelfHostedAuth/SignInUseCase");

export namespace SignInUseCase {
    export type Interface = ISignInUseCase;
    export type Params = ISignInParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<SelfHostedAuthGateway.Token, UseCaseError>>;
}
