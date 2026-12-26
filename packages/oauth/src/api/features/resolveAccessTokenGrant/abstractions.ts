import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Grant } from "~/api/domain/Grant.js";
import type { InvalidAccessTokenError } from "~/api/domain/errors.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { SigningKeys } from "~/api/features/signingKeys/abstractions.js";

export interface IResolveAccessTokenGrantParams {
    token: string;
    /**
     * The resource the request is for, as the path its `OAuthResource` registered under the API:
     * `""` for the API itself, `"/mcp"` for the MCP endpoint. A token for any other is refused.
     */
    resource: string;
}

type ResolveAccessTokenGrantError =
    | InvalidAccessTokenError
    | OAuthPersistenceError
    | SigningKeys.Error;

/**
 * The grant a Webiny access token belongs to, whichever tenant the request runs in. The token is
 * only a reference, so every request checks it again:
 *
 * - its signature must be one of the keys in `SigningKeys` (only Webiny holds them, which is what
 *   checks the issuer), and it must not have expired;
 * - it must be for the resource the request is for (RFC 8707);
 * - its grant must still back it: revoking the grant, or its absolute expiry, ends every token
 *   issued for it on their next request.
 *
 * Which tenants the token works in is the grant's to say (`Grant.covers`); the caller checks that.
 * Anything the token got wrong is an `InvalidAccessTokenError`, which a caller answers with a 401.
 */
export interface IResolveAccessTokenGrantUseCase {
    execute(
        params: IResolveAccessTokenGrantParams
    ): Promise<Result<Grant, ResolveAccessTokenGrantError>>;
}

export const ResolveAccessTokenGrantUseCase = createAbstraction<IResolveAccessTokenGrantUseCase>(
    "OAuth/ResolveAccessTokenGrantUseCase"
);

export namespace ResolveAccessTokenGrantUseCase {
    export type Interface = IResolveAccessTokenGrantUseCase;
    export type Params = IResolveAccessTokenGrantParams;
    export type Error = ResolveAccessTokenGrantError;
}
