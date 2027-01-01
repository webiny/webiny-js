import { API_KEYS } from "~/domain/tenancy/coreDataKinds.js";
import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { SecurityStorageOperations } from "~/features/security/shared/abstractions.js";
import { ScopeTenant } from "~/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "~/features/tenancy/TenantCopy/index.js";
import type { StorageApiKey } from "~/types/security.js";

class StoredApiKeysReaderImpl implements TenantDataReader.Interface<StorageApiKey> {
    public readonly kind = API_KEYS;

    public constructor(
        private readonly storageOperations: SecurityStorageOperations.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read(
        params: TenantDataReader.Params
    ): Promise<TenantDataReader.Page<StorageApiKey>> {
        const apiKeys = await this.storageOperations.listApiKeys({
            where: { tenant: this.scopeTenant.getId() }
        });
        const records = apiKeys.map(item => TenantDataRecord.single(this.kind, item.id, item));
        return TenantDataPage.ofList(records, params);
    }

    public async find({
        keys
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<StorageApiKey>[]> {
        const tenant = this.scopeTenant.getId();
        const found = await Promise.all(
            keys.map(id => this.storageOperations.getApiKey({ id, tenant }))
        );
        return found
            .filter(item => item !== null)
            .map(item => TenantDataRecord.single(this.kind, item.id, item));
    }
}

export const StoredApiKeysReader = TenantDataReader.createImplementation({
    implementation: StoredApiKeysReaderImpl,
    dependencies: [SecurityStorageOperations, ScopeTenant]
});
