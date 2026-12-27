import { Result } from "@webiny/feature/api";
import type { CmsEntry, CmsEntryValues, CmsModel } from "@webiny/api-headless-cms/types/index.js";
import {
    GetTenantByIdUseCase,
    TenantStorageId,
    TenantStorages
} from "@webiny/api-core/exports/api/tenancy.js";
import { TenantNotFoundError } from "~/api/domain/errors.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantInstallStorage } from "~/shared/TenantInstallStorage.js";
import { TenantStorageChoice } from "~/shared/TenantStorageChoice.js";
import { TenantEntryStorages as Abstraction } from "./abstractions.js";

class TenantEntryStorages implements Abstraction.Interface {
    constructor(
        private tenantStorages: TenantStorages.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface
    ) {}

    async forNew(
        parent: string | null | undefined
    ): Promise<Result<TenantStorageId | null, Abstraction.Error>> {
        if (!parent || TenantInstallStorage.isPickedOnEntry(parent)) {
            return Result.ok(null);
        }
        if (!this.hasStorageChoice()) {
            return Result.ok(null);
        }

        const creator = await this.getTenantById.execute(parent);
        if (creator.isFail()) {
            return Result.fail(new TenantNotFoundError(parent));
        }
        return Result.ok(this.tenantStorages.forTenant(creator.value));
    }

    async nameIn<T extends CmsEntryValues>(
        model: CmsModel,
        entries: CmsEntry<T>[]
    ): Promise<CmsEntry<T>[]> {
        if (model.modelId !== TENANT_MODEL_ID) {
            return entries;
        }
        // With one storage, the Tenant model has no field for it.
        if (!this.hasStorageChoice()) {
            return entries;
        }
        return Promise.all(entries.map(entry => this.nameInEntry(entry)));
    }

    private async nameInEntry<T extends CmsEntryValues>(entry: CmsEntry<T>): Promise<CmsEntry<T>> {
        const { extensions, isInstalled, parent } = entry.values;
        if (TenantStorageId.parse(extensions?.storage)) {
            return entry;
        }

        if (TenantInstallStorage.isStillToBePicked({ parent, isInstalled })) {
            return entry;
        }

        // Before install, only its creator has a record.
        const storage = await this.recordedStorage(isInstalled === true ? entry.entryId : parent);
        if (!storage) {
            return entry;
        }

        const values = {
            ...entry.values,
            extensions: { ...extensions, storage: storage.toString() }
        };
        return { ...entry, values };
    }

    private hasStorageChoice(): boolean {
        return TenantStorageChoice.among(this.tenantStorages.list()).isNeeded();
    }

    private async recordedStorage(tenantId: string): Promise<TenantStorageId | null> {
        const tenant = await this.getTenantById.execute(tenantId);
        if (tenant.isFail()) {
            return null;
        }
        return TenantStorageId.parse(tenant.value.settings?.storage);
    }
}

export default Abstraction.createImplementation({
    implementation: TenantEntryStorages,
    dependencies: [TenantStorages, GetTenantByIdUseCase]
});
