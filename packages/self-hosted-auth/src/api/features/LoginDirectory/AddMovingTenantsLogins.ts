import { Result } from "@webiny/feature/api";
import { TenantMovePreparation } from "@webiny/api-core/features/tenancy/TenantMovePreparation/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { ExistingLoginsIndexer } from "./abstractions.js";

/* The indexer saves its own place, so this only says that there is more. */
const MORE = "more";

/*
 * Adds the logins of the storage a tenant moves away from to root's map, if the background task hasn't
 * yet. The storage it moves to can be finished already, and then the tenant's would never be added.
 */
class AddMovingTenantsLoginsImpl implements TenantMovePreparation.Interface {
    public readonly id = "selfHostedLogins";

    public constructor(
        private readonly indexer: ExistingLoginsIndexer.Interface,
        private readonly storages: TenantStorages.Interface
    ) {}

    public async prepare({ tenant }: TenantMovePreparation.Params): TenantMovePreparation.Return {
        let pages = 0;
        const indexed = await this.indexer.index({
            upTo: this.storages.forTenant(tenant).toString(),
            shouldPause: () => pages++ > 0
        });
        if (indexed.isFail()) {
            return Result.fail(indexed.error);
        }
        return Result.ok({ next: indexed.value === "paused" ? MORE : null });
    }
}

export const AddMovingTenantsLogins = TenantMovePreparation.createImplementation({
    implementation: AddMovingTenantsLoginsImpl,
    dependencies: [ExistingLoginsIndexer, TenantStorages]
});
