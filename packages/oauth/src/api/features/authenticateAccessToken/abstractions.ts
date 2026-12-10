import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { ResolveAccessTokenGrantUseCase } from "~/api/features/resolveAccessTokenGrant/abstractions.js";

export type IAuthenticateAccessTokenParams = ResolveAccessTokenGrantUseCase.Params;

export interface IAuthenticatedAccess {
    // The grant the token was checked against, still active.
    grant: Grant;
    // Who the request acts as: the grant's user, with the client on `context.oauth`.
    identity: IdentityData;
}

type AuthenticateAccessTokenError = ResolveAccessTokenGrantUseCase.Error;

/**
 * Checks a request's Webiny access token, in the tenant scope the request runs in: the token must be
 * one `ResolveAccessTokenGrantUseCase` accepts, and its grant must cover the scope's tenant (the
 * request's `x-tenant`).
 *
 * Anything the token got wrong is an `InvalidAccessTokenError`, which a caller answers with a 401.
 * The grant is kept for the rest of the request (`VerifiedGrant`).
 */
export interface IAuthenticateAccessTokenUseCase {
    execute(
        params: IAuthenticateAccessTokenParams
    ): Promise<Result<IAuthenticatedAccess, AuthenticateAccessTokenError>>;
}

export const AuthenticateAccessTokenUseCase = createAbstraction<IAuthenticateAccessTokenUseCase>(
    "OAuth/AuthenticateAccessTokenUseCase"
);

export namespace AuthenticateAccessTokenUseCase {
    export type Interface = IAuthenticateAccessTokenUseCase;
    export type Params = IAuthenticateAccessTokenParams;
    export type Access = IAuthenticatedAccess;
    export type Error = AuthenticateAccessTokenError;
}
