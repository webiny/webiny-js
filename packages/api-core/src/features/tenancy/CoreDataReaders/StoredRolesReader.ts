import { ROLES } from "~/domain/tenancy/coreDataKinds.js";
import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { SecurityStorageOperations } from "~/features/security/shared/abstractions.js";
import { ScopeTenant } from "~/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "~/features/tenancy/TenantCopy/index.js";
import type { Role } from "~/types/security.js";

/* Roles defined in code aren't stored, so every storage has them already. */
class StoredRolesReaderImpl implements TenantDataReader.Interface<Role> {
    public readonly kind = ROLES;

    public constructor(
        private readonly storageOperations: SecurityStorageOperations.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read(params: TenantDataReader.Params): Promise<TenantDataReader.Page<Role>> {
        const roles = await this.storageOperations.listRoles({
            where: { tenant: this.scopeTenant.getId() }
        });
        const records = roles.map(item => TenantDataRecord.single(this.kind, item.id, item));
        return TenantDataPage.ofList(records, params);
    }

    public async find({ keys }: TenantDataReader.FindParams): Promise<TenantDataRecord<Role>[]> {
        const tenant = this.scopeTenant.getId();
        const found = await Promise.all(
            keys.map(id => this.storageOperations.getRole({ where: { id, tenant } }))
        );
        return found
            .filter(item => item !== null)
            .map(item => TenantDataRecord.single(this.kind, item.id, item));
    }
}

export const StoredRolesReader = TenantDataReader.createImplementation({
    implementation: StoredRolesReaderImpl,
    dependencies: [SecurityStorageOperations, ScopeTenant]
});
