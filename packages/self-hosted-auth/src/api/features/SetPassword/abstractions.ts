import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { WeakPasswordError, NotAuthorizedError } from "~/api/domain/errors.js";
import type { AccountExistsError } from "~/api/domain/errors.js";
import type { CredentialsPersistenceError } from "~/api/domain/errors.js";

export interface SetPasswordInput {
    userId: string;
    email: string;
    password: string;
}

export type SetPasswordError =
    | WeakPasswordError
    | NotAuthorizedError
    | AccountExistsError
    | CredentialsPersistenceError;

export interface ISetPasswordUseCase {
    execute(input: SetPasswordInput): Promise<Result<true, SetPasswordError>>;
}

/**
 * Creates or replaces the credential of a user of the current tenant. Used to seed the first admin
 * and to change passwords. Authorization is the caller's responsibility.
 */
export const SetPasswordUseCase = createAbstraction<ISetPasswordUseCase>("SetPasswordUseCase");

export namespace SetPasswordUseCase {
    export type Interface = ISetPasswordUseCase;
    export type Input = SetPasswordInput;
    export type Error = SetPasswordError;
}
