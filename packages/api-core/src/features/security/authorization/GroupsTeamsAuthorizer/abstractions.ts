import { createAbstraction } from "@webiny/feature/api";
import type { SecurityPermission } from "~/types/security.js";
import { Identity } from "~/features/security/IdentityContext/index.js";

export interface ITenantPermission extends SecurityPermission {
    _src: string;
}

export interface IPermissionsProcessor {
    getPermissions(identity: Identity): Promise<ITenantPermission[] | null>;
}

/*
 * Assumption relied on by workflows' team-level read check: a user's permissions come from
 * `RolesTeamsAuthorizer` and `GetPermissionsFromIdentity`, narrowed only by `AssumedPermissions`.
 * An implementation registered ahead of them with `registerInstance` or in a parent container
 * resolves first and changes that, so the project must turn the shortcut off (workflows'
 * `TeamReadShortcut`). A `TeamIdentity` asks for a team's permissions, not a user's.
 */
export const PermissionsProcessor =
    createAbstraction<IPermissionsProcessor>("PermissionsProcessor");

export namespace PermissionsProcessor {
    export type Interface = IPermissionsProcessor;
    export type Permissions = ITenantPermission[];
}
