import { Result } from "@webiny/feature/api";
import { Connection } from "~/api/domain/Connection.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { GrantLastUses } from "~/api/domain/GrantLastUses.js";
import { CoveredTenantsRepository } from "~/api/features/coveredTenants/abstractions.js";
import { ConnectionsRepository as RepositoryAbstraction } from "./abstractions.js";

class ConnectionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private coveredTenants: CoveredTenantsRepository.Interface) {}

    async describe(grants: Grant[], lastUses: GrantLastUses) {
        const now = Date.now();
        const active = grants.filter(grant => grant.isUsable(now));
        const tenants = await this.coveredTenants.listForGrants(active);
        if (tenants.isFail()) {
            return Result.fail(tenants.error);
        }

        const newestFirst = [...active].sort((a, b) => b.createdAt - a.createdAt);
        return Result.ok(
            newestFirst.flatMap(grant => {
                const connection = Connection.of(grant, tenants.value, lastUses, now);
                return connection ? [connection.toDto()] : [];
            })
        );
    }
}

export const ConnectionsRepository = RepositoryAbstraction.createImplementation({
    implementation: ConnectionsRepositoryImpl,
    dependencies: [CoveredTenantsRepository]
});
