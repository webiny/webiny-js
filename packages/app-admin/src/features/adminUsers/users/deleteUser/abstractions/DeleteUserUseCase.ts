import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    CannotDeleteOwnAccountError,
    UserNotAuthorizedError,
    UserNotFoundError,
    UserPersistenceError
} from "~/domain/adminUser/errors.js";

export interface IDeleteUserUseCaseParams {
    id: string;
}

export interface IDeleteUserErrors {
    notFound: UserNotFoundError;
    cannotDeleteOwnAccount: CannotDeleteOwnAccountError;
    notAuthorized: UserNotAuthorizedError;
    persistence: UserPersistenceError;
    gateway: GatewayError;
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
