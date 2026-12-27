import { TenantDataPage } from "@webiny/api-core/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CMS_GROUPS } from "~/domain/tenantCopy/index.js";
import { ListGroupsStorageOperation } from "~/features/shared/storageOperations/index.js";
import type { CmsGroup } from "~/types/index.js";

class StoredGroupsReaderImpl implements TenantDataReader.Interface<CmsGroup> {
    public readonly kind = CMS_GROUPS;

    public constructor(
        private readonly listGroups: ListGroupsStorageOperation.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read(params: TenantDataReader.Params): Promise<TenantDataReader.Page<CmsGroup>> {
        const groups = await this.listGroups.execute({
            where: { tenant: this.scopeTenant.getId() }
        });
        const records = groups.map(group => TenantDataRecord.single(this.kind, group.id, group));
        return TenantDataPage.ofList(records, params);
    }
}

export const StoredGroupsReader = TenantDataReader.createImplementation({
    implementation: StoredGroupsReaderImpl,
    dependencies: [ListGroupsStorageOperation, ScopeTenant]
});
