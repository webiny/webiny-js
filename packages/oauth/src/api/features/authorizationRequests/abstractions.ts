import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IAuthorizationRequestRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IAuthorizationRequestRepositoryErrors[keyof IAuthorizationRequestRepositoryErrors];

/**
 * `/oauth/authorize` requests waiting for the user in Admin. An expired request reads as `null`.
 */
export interface IAuthorizationRequestRepository {
    create(request: AuthorizationRequest): Promise<Result<void, RepositoryError>>;
    get(id: string): Promise<Result<AuthorizationRequest | null, RepositoryError>>;
    delete(id: string): Promise<Result<void, RepositoryError>>;
}

export const AuthorizationRequestRepository = createAbstraction<IAuthorizationRequestRepository>(
    "OAuth/AuthorizationRequestRepository"
);

export namespace AuthorizationRequestRepository {
    export type Interface = IAuthorizationRequestRepository;
    export type Error = RepositoryError;
}
