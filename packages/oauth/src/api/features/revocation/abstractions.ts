import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { ClientAuthenticator } from "~/api/features/clients/abstractions.js";

/**
 * Ends a grant: marks it revoked, so its access tokens stop working on their next request, and
 * deletes its refresh tokens, so none can be exchanged again. Revoking a grant that is already
 * revoked, expired or gone succeeds. Works on the records of the scope it is resolved in, so resolve
 * it from root's (`TenantScopes.withRootTenant`).
 */
export interface IGrantRevoker {
    revoke(grantId: string): Promise<Result<void, OAuthPersistenceError>>;
}

export const GrantRevoker = createAbstraction<IGrantRevoker>("OAuth/GrantRevoker");

export namespace GrantRevoker {
    export type Interface = IGrantRevoker;
}

/**
 * `POST /oauth/revoke` (RFC 7009): the client gives up a refresh token or an access token, and the
 * whole grant behind it is revoked. A token that is unknown, expired or already revoked succeeds
 * all the same (RFC 7009 §2.2): there is nothing left for it to do. A confidential client
 * authenticates as it would at the token endpoint. Resolve it from root's scope.
 */
export interface IRevokeTokenUseCase {
    execute(request: ClientAuthenticator.Request): Promise<Result<void, OAuthProtocolError>>;
}

export const RevokeTokenUseCase = createAbstraction<IRevokeTokenUseCase>(
    "OAuth/RevokeTokenUseCase"
);

export namespace RevokeTokenUseCase {
    export type Interface = IRevokeTokenUseCase;
}
