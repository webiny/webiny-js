import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CannotDeleteOwnAccountError } from "~/domain/adminUser/errors.js";
import type { UserNotAuthorizedError } from "~/domain/adminUser/errors.js";
import type { UserNotFoundError } from "~/domain/adminUser/errors.js";
import type { UserPersistenceError } from "~/domain/adminUser/errors.js";

export interface IDeleteUserUseCaseParams {
    id: string;
}

export interface IDeleteUserErrors {
    notFound: UserNotFoundError;
    cannotDeleteOwnAccount: CannotDeleteOwnAccountError;
    notAuthorized: UserNotAuthorizedError;
    persistence: UserPersistenceError;
    domain: DomainError;
}

type UseCaseError = IDeleteUserErrors[keyof IDeleteUserErrors];

export interface IDeleteUserUseCase {
    execute(params: IDeleteUserUseCaseParams): Promise<Result<boolean, UseCaseError>>;
}

export const DeleteUserUseCase = createAbstraction<IDeleteUserUseCase>("DeleteUserUseCase");

export namespace DeleteUserUseCase {
    export type Interface = IDeleteUserUseCase;
    export type Params = IDeleteUserUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
