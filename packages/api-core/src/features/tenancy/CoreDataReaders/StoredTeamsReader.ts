import { TEAMS } from "~/domain/tenancy/coreDataKinds.js";
import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { SecurityStorageOperations } from "~/features/security/shared/abstractions.js";
import { ScopeTenant } from "~/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "~/features/tenancy/TenantCopy/index.js";
import type { Team } from "~/types/security.js";

/* Teams defined in code aren't stored, so every storage has them already. */
class StoredTeamsReaderImpl implements TenantDataReader.Interface<Team> {
    public readonly kind = TEAMS;

    public constructor(
        private readonly storageOperations: SecurityStorageOperations.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read(params: TenantDataReader.Params): Promise<TenantDataReader.Page<Team>> {
        const teams = await this.storageOperations.listTeams({
            where: { tenant: this.scopeTenant.getId() }
        });
        const records = teams.map(item => TenantDataRecord.single(this.kind, item.id, item));
        return TenantDataPage.ofList(records, params);
    }

    public async find({ keys }: TenantDataReader.FindParams): Promise<TenantDataRecord<Team>[]> {
        const tenant = this.scopeTenant.getId();
        const found = await Promise.all(
            keys.map(id => this.storageOperations.getTeam({ where: { id, tenant } }))
        );
        return found
            .filter(item => item !== null)
            .map(item => TenantDataRecord.single(this.kind, item.id, item));
    }
}

export const StoredTeamsReader = TenantDataReader.createImplementation({
    implementation: StoredTeamsReaderImpl,
    dependencies: [SecurityStorageOperations, ScopeTenant]
});
