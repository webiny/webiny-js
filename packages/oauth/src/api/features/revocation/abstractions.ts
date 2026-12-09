import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { GrantRevocationReason, GrantTenantRemovalReason } from "~/api/domain/types.js";
import type { ClientAuthenticator } from "~/api/features/clients/abstractions.js";

/**
 * Ends a grant: marks it revoked, so its access tokens stop working on their next request, and
 * deletes its refresh tokens, so none can be exchanged again. Revoking a grant that is already
 * revoked, expired or gone succeeds. Ending an active grant publishes `GrantAfterRevokeEvent` with
 * the reason.
 */
export interface IGrantRevoker {
    revoke(
        grantId: string,
        reason: GrantRevocationReason
    ): Promise<Result<void, OAuthPersistenceError>>;
}

export const GrantRevoker = createAbstraction<IGrantRevoker>("OAuth/GrantRevoker");

export namespace GrantRevoker {
    export type Interface = IGrantRevoker;
}

/** What taking a tenant off a grant did: the grant still covers others, or it was revoked. */
export type GrantTenantRemoval = "removed" | "revoked";

/**
 * Takes one tenant off a grant: its tokens stop working there on their next request and keep
 * working in its other tenants. Taking off the last tenant revokes the grant (`GrantRevoker`). A
 * grant that doesn't cover the tenant is left as it is ("removed").
 */
export interface IGrantTenantRemover {
    remove(
        grant: Grant,
        tenantId: string,
        reason: GrantTenantRemovalReason
    ): Promise<Result<GrantTenantRemoval, OAuthPersistenceError>>;
}

export const GrantTenantRemover = createAbstraction<IGrantTenantRemover>(
    "OAuth/GrantTenantRemover"
);

export namespace GrantTenantRemover {
    export type Interface = IGrantTenantRemover;
    export type Removal = GrantTenantRemoval;
}

/**
 * `POST /oauth/revoke` (RFC 7009): the client gives up a refresh token or an access token, and the
 * whole grant behind it is revoked. A token that is unknown, expired or already revoked succeeds
 * all the same (RFC 7009 §2.2): there is nothing left for it to do. A confidential client
 * authenticates as it would at the token endpoint.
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
