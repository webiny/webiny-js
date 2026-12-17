import { createAbstraction } from "@webiny/feature/api";
import type { SecurityPermission } from "~/types/security.js";
import { Identity } from "~/features/security/IdentityContext/index.js";

export interface IAuthorizer {
    authorize(identity: Identity): Promise<SecurityPermission[] | null>;
}

/*
 * Assumption relied on by workflows' team-level read check: a user's permissions come from
 * `RolesTeamsAuthorizer` and `GetPermissionsFromIdentity`, narrowed only by `AssumedPermissions`.
 * An implementation registered ahead of them with `registerInstance` or in a parent container
 * resolves first and changes that, so the project must turn the shortcut off (workflows'
 * `TeamReadShortcut`). A `TeamIdentity` asks for a team's permissions, not a user's.
 */
/** Retrieve permissions for an identity. */
export const Authorizer = createAbstraction<IAuthorizer>("Authorizer");

export namespace Authorizer {
    export type Interface = IAuthorizer;
}
