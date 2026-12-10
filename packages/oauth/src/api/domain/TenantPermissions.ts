import type { SecurityPermission } from "@webiny/api-core/types/security.js";

// Added to every permission list when advanced access control is on; it grants nothing by itself.
const AACL_MARKER = "aacl";

/** A user's permissions in one tenant, as the identity context lists them there. */
export class TenantPermissions {
    private constructor(private readonly permissions: readonly SecurityPermission[]) {}

    static of(permissions: readonly SecurityPermission[]): TenantPermissions {
        return new TenantPermissions(permissions);
    }

    /** Whether the user can do anything at all in the tenant: an app acting for them there can't if not. */
    allowAnything(): boolean {
        return this.permissions.some(permission => {
            return permission.name !== AACL_MARKER;
        });
    }
}
