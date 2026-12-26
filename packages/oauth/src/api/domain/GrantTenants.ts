import { Result } from "@webiny/feature/api";
import { NoTenantsSelectedError } from "./errors.js";

/**
 * The tenants a grant covers: the ones the user ticked on the consent screen. A token of the grant
 * is accepted in each of them, with the user's permissions there, and in no other. In the order the
 * user ticked them, without duplicates; a grant always covers at least one.
 */
export class GrantTenants {
    private constructor(private readonly ids: readonly string[]) {}

    /** The tenants a user picked, duplicates dropped. Picking none is refused. */
    static create(ids: readonly string[]): Result<GrantTenants, NoTenantsSelectedError> {
        const unique = [...new Set(ids)];
        if (unique.length === 0) {
            return Result.fail(new NoTenantsSelectedError());
        }
        return Result.ok(new GrantTenants(unique));
    }

    /** As storage holds them. */
    static fromStored(ids: readonly string[]): GrantTenants {
        return new GrantTenants([...ids]);
    }

    includes(tenantId: string): boolean {
        return this.ids.includes(tenantId);
    }

    /** This list without `tenantId`. It may leave none: see `isEmpty`. */
    without(tenantId: string): GrantTenants {
        return new GrantTenants(this.ids.filter(id => id !== tenantId));
    }

    /** Whether no tenant is left, after `without`. A grant with none left is revoked. */
    isEmpty(): boolean {
        return this.ids.length === 0;
    }

    /** The tenants of this list that `allowed` doesn't include. */
    outside(allowed: readonly string[]): string[] {
        return this.ids.filter(id => !allowed.includes(id));
    }

    toArray(): string[] {
        return [...this.ids];
    }
}
