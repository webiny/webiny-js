import { RootTenantId } from "@webiny/api-core/features/tenancy/TenantStorages/RootTenantId.js";

export interface TenantValues {
    name: string;
    /**
     * URL of the tenant's logo, shown in the admin navigation. Without one, the admin shows the
     * tenant's initials.
     */
    logo?: string | null;
    description: string;
    isInstalled: boolean;
    status: "enabled" | "disabled";
    /**
     * The tenant that created this one. Every entry lives in root's CMS, whichever tenant created
     * it; this says whose it is. Set once, when the entry is created. Entries created before it
     * existed have none: they're root's.
     */
    parent?: string | null;
    /**
     * The tenant's path, root first (`root/A/A1`), which lists a tenant's descendants by prefix.
     * Set with `parent`. Entries created before it existed have none: they're root's children.
     */
    path?: string | null;
    extensions: TenantExtensions;
}

export interface TenantExtensions {
    /**
     * The storage the tenant was created on, as picked in the Tenant Manager when the deploy has more
     * than one. A mirror for the form: the tenant runs on the storage its core `settings.storage`
     * names, which install sets from this, and which wins when the two disagree. Once installed, only
     * a switch to a copy on another storage changes it.
     */
    storage?: string | null;
}

export interface TenantDto {
    id: string;
    values: TenantValues;
}

export const rootTenantDto: TenantDto = {
    id: RootTenantId.VALUE,
    values: {
        name: "Root",
        isInstalled: true,
        description: "Platform Root",
        status: "enabled",
        parent: null,
        path: RootTenantId.VALUE,
        extensions: {}
    }
};

export class Tenant {
    private constructor(private dto: TenantDto) {}

    static from(dto: TenantDto) {
        return new Tenant(dto);
    }

    get id() {
        return this.dto.id;
    }

    get values() {
        return this.dto.values;
    }

    /** The tenant that created this one (root for an entry created before parents were recorded). */
    get parent(): string | null {
        if (this.isRoot()) {
            return null;
        }
        return RootTenantId.orRoot(this.dto.values.parent);
    }

    /** The id of the storage its entry names, or `null` when it names none. */
    get storage(): string | null {
        return this.dto.values.extensions?.storage || null;
    }

    isRoot(): boolean {
        return RootTenantId.isRoot(this.dto.id);
    }

    /** Whether it can be moved to another storage at all: root never, the others once installed. */
    isMovable(): boolean {
        return this.dto.values.isInstalled === true && !this.isRoot();
    }
}
