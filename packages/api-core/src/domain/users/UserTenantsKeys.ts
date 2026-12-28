/*
 * The keys of root's records of which tenants a user is in: one record per tenant, and one per storage
 * that was asked for the user. A user's records are in a collection of their own, so one read lists
 * them.
 */
export class UserTenantsKeys {
    private constructor(private readonly prefix: string) {}

    static of(userId: string): UserTenantsKeys {
        return new UserTenantsKeys(`userTenants:${encodeURIComponent(userId)}`);
    }

    get collection(): string {
        return this.prefix;
    }

    tenant(tenantId: string): string {
        return `${this.prefix}:tenant:${encodeURIComponent(tenantId)}`;
    }

    askedStorage(storageId: string): string {
        return `${this.prefix}:askedStorage:${encodeURIComponent(storageId)}`;
    }
}
