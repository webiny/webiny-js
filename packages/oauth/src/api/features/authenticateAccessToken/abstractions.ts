import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { InvalidAccessTokenError } from "~/api/domain/errors.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { SigningKeys } from "~/api/features/signingKeys/abstractions.js";

export interface IAuthenticateAccessTokenParams {
    token: string;
    /**
     * The resource the request is for, as the path its `OAuthResource` registered under the API:
     * `""` for the API itself, `"/mcp"` for the MCP endpoint. A token for any other is refused.
     */
    resource: string;
}

export interface IAuthenticatedAccess {
    // The grant the token was checked against, still active.
    grant: Grant;
    // Who the request acts as: the grant's user, with the client on `context.oauth`.
    identity: IdentityData;
}

type AuthenticateAccessTokenError =
    | InvalidAccessTokenError
    | OAuthPersistenceError
    | SigningKeys.Error;

/**
 * Checks a request's Webiny access token, in the tenant scope the request runs in. The token is
 * only a reference, so every request checks it again:
 *
 * - its signature must be one of the keys in `SigningKeys` (only Webiny holds them, which is what
 *   checks the issuer), and it must not have expired;
 * - it must be for the resource the request is for (RFC 8707);
 * - it must be for the scope's tenant;
 * - its grant must still back it: revoking the grant, or its absolute expiry, ends every token
 *   issued for it on their next request.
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
