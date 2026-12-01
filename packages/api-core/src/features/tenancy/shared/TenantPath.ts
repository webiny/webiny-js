import type { Tenant } from "~/types/tenancy.js";
import { RootTenantId } from "~/features/tenancy/TenantStorages/RootTenantId.js";

/** What `TenantPath.fromStored` reads: a tenant record, which before paths existed had none. */
export type StoredTenantPath = Pick<Tenant, "id" | "parent"> & { path?: string | null };

/**
 * A tenant's place in the hierarchy: its ancestors and itself, root first, joined with `/`.
 * Root is `root`, a tenant A created by root is `root/A`, and a tenant A1 created by A is
 * `root/A/A1`. A path is set once, when the tenant is created, and never changes, so nothing ever
 * moves a subtree and no other record has to be rewritten.
 *
 * Use cases and storage pass `TenantPath` around; storage writes `toString()` into its column or
 * key, and reads a record back with `fromStored`.
 */
export class TenantPath {
    static readonly SEPARATOR = "/";

    /** Characters a new tenant's id may not contain: the path separator and the DynamoDB key one. */
    static readonly FORBIDDEN_ID_CHARACTERS = ["/", "#"] as const;

    private readonly segments: readonly string[];

    private constructor(private readonly value: string) {
        this.segments = value.split(TenantPath.SEPARATOR);
    }

    /** Root's path: its id. */
    static root(): TenantPath {
        return new TenantPath(RootTenantId.VALUE);
    }

    /** The path of a new tenant: its parent's path plus its own id; root's (no parent) is its id. */
    static forNew(id: string, parent: TenantPath | null): TenantPath {
        if (!parent) {
            return new TenantPath(id);
        }
        return new TenantPath(`${parent.value}${TenantPath.SEPARATOR}${id}`);
    }

    /**
     * The path of a tenant read from storage. A record written before paths existed has none:
     * root's is `root`, a tenant whose parent is root (or that has no parent) is `root/{id}`, and a
     * deeper one is read as its parent's child of root (`root/{parent}/{id}`). No project had
     * tenants below the first level when paths were added, so only the first two cases occur.
     */
    static fromStored(tenant: StoredTenantPath): TenantPath {
        if (tenant.path) {
            return new TenantPath(tenant.path);
        }
        if (RootTenantId.isRoot(tenant.id)) {
            return TenantPath.root();
        }
        if (!tenant.parent || RootTenantId.isRoot(tenant.parent)) {
            return TenantPath.forNew(tenant.id, TenantPath.root());
        }
        return TenantPath.forNew(tenant.id, TenantPath.forNew(tenant.parent, TenantPath.root()));
    }

    /**
     * The path of the tenant `parentId`, to put a new tenant or a listing below it. A parent's
     * path comes from its record (`stored`); root's is known without one, since root can be a
     * parent before it's installed. Any other parent without a record has no path: `null`.
     */
    static forParent(parentId: string, stored: StoredTenantPath | null): TenantPath | null {
        if (stored) {
            return TenantPath.fromStored(stored);
        }
        return RootTenantId.isRoot(parentId) ? TenantPath.root() : null;
    }

    /** The first character a new tenant's id may not contain, if it has one. */
    static findForbiddenCharacter(id: string): string | undefined {
        return TenantPath.FORBIDDEN_ID_CHARACTERS.find(character => id.includes(character));
    }

    /** The parent's path, or `null` for root. */
    parent(): TenantPath | null {
        const index = this.value.lastIndexOf(TenantPath.SEPARATOR);
        return index === -1 ? null : new TenantPath(this.value.slice(0, index));
    }

    /** Ids of the tenant's ancestors, root first; empty for root. */
    ancestors(): string[] {
        return this.segments.slice(0, -1);
    }

    /** What every descendant's path starts with. The separator keeps a sibling `AB` out of `A`'s. */
    descendantsPrefix(): string {
        return `${this.value}${TenantPath.SEPARATOR}`;
    }

    /** This tenant is below `ancestor` in the hierarchy (never true for the tenant itself). */
    isDescendantOf(ancestor: TenantPath): boolean {
        return this.value.startsWith(ancestor.descendantsPrefix());
    }

    equals(other: TenantPath): boolean {
        return this.value === other.value;
    }

    toString(): string {
        return this.value;
    }
}
