import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface ILogOutErrors {
    /** The identity provider's logout callback failed. The local session is cleared regardless. */
    gateway: GatewayError;
}

type UseCaseError = ILogOutErrors[keyof ILogOutErrors];

export interface ILogOutUseCase {
    execute(): Promise<Result<void, UseCaseError>>;
}

export const LogOutUseCase = createAbstraction<ILogOutUseCase>("LogOutUseCase");

export namespace LogOutUseCase {
    export type Interface = ILogOutUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
