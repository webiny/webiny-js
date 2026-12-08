import type { Grant } from "./Grant.js";
import type { ConnectionDto, OAuthTenantDto } from "./types.js";

/**
 * A grant as a person manages it in Admin's Connected apps: one app acting for its user in the
 * tenants it still covers, until it ends. Only an active grant is a connection.
 */
export class Connection {
    private constructor(
        private readonly grant: Grant,
        private readonly tenants: OAuthTenantDto[]
    ) {}

    /**
     * The grant's connection, named with `tenants` (by id): a tenant that is no longer among them
     * was deleted or disabled, and is left out. `null` for a grant that has ended.
     */
    static of(grant: Grant, tenants: ReadonlyMap<string, OAuthTenantDto>, now: number) {
        if (!grant.isUsable(now)) {
            return null;
        }
        const covered = grant.tenants.toArray().flatMap(id => {
            const tenant = tenants.get(id);
            return tenant ? [{ id: tenant.id, name: tenant.name }] : [];
        });
        return new Connection(grant, covered);
    }

    toDto(): ConnectionDto {
        const { grant } = this;
        return {
            id: grant.id,
            clientId: grant.clientId,
            clientName: grant.clientName,
            redirectHost: grant.redirectHost,
            user: {
                id: grant.identity.id,
                displayName: grant.identity.displayName,
                email: grant.identity.email ?? null
            },
            tenants: this.tenants,
            createdAt: new Date(grant.createdAt).toISOString(),
            lastUsedAt: grant.lastUsedAt === null ? null : new Date(grant.lastUsedAt).toISOString(),
            expiresAt: new Date(grant.expiresAt).toISOString()
        };
    }
}
