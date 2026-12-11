import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Identity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { GrantTenantAccessLostError } from "~/api/domain/errors.js";
import type { InvalidAccessTokenError } from "~/api/domain/errors.js";
import type { AuthenticateAccessTokenUseCase } from "~/api/features/authenticateAccessToken/abstractions.js";

type AuthenticateGrantError = InvalidAccessTokenError | GrantTenantAccessLostError;

export interface IAuthenticatedGrant extends AuthenticateAccessTokenUseCase.Access {
    /*
     * The identity the permissions were loaded for. Run the scope's work as this object: permissions
     * are cached per identity object, so its checks then reuse them instead of loading them again.
     */
    authenticatedIdentity: Identity;
}

/**
 * Lets a grant's client in to the tenant scope it is resolved from, as the grant's user, for an
 * endpoint that names the tenant itself (as `/mcp` does with each call's `tenant` argument) instead
 * of trusting `x-tenant`. The grant comes from `ResolveAccessTokenGrantUseCase`.
 *
 * The grant must cover the scope's tenant, and the user must still be able to do something there:
 * the identity's permissions are loaded in this scope, from the user's current roles in this tenant.
 * Losing access in one tenant (`GrantTenantAccessLostError`) leaves the others of the grant working.
 * The grant is kept for the rest of the scope's work (`VerifiedGrant`).
 */
export interface IAuthenticateGrantUseCase {
    execute(grant: Grant): Promise<Result<IAuthenticatedGrant, AuthenticateGrantError>>;
}

export const AuthenticateGrantUseCase = createAbstraction<IAuthenticateGrantUseCase>(
    "OAuth/AuthenticateGrantUseCase"
);

export namespace AuthenticateGrantUseCase {
    export type Interface = IAuthenticateGrantUseCase;
    export type Error = AuthenticateGrantError;
    export type Access = IAuthenticatedGrant;
}
