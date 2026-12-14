import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { GrantRevalidationError, OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";

type RevalidationError = GrantRevalidationError | OAuthPersistenceError;

/**
 * Checked on every refresh, before new tokens are issued: whether the grant's user may still have
 * them. A `GrantRevalidationError` revokes the grant, and the client has to sign in again; an
 * `OAuthPersistenceError` refuses this refresh only (`server_error`), so the client can retry.
 *
 * By default the user has to be able to do something in at least one of the grant's tenants. That
 * covers users whose roles live in Webiny (Cognito, self-hosted auth). A project whose users come
 * from an IdP's claims (Okta, Auth0) can decorate it to also ask the IdP whether the user is still
 * active.
 */
export interface IOAuthGrantRevalidator {
    revalidate(grant: Grant): Promise<Result<void, RevalidationError>>;
}

export const OAuthGrantRevalidator =
    createAbstraction<IOAuthGrantRevalidator>("OAuth/GrantRevalidator");

export namespace OAuthGrantRevalidator {
    export type Interface = IOAuthGrantRevalidator;
    export type Error = RevalidationError;
}
