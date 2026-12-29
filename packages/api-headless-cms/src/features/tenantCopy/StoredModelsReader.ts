import { TenantDataPage } from "@webiny/api-core/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CMS_MODELS } from "~/domain/tenantCopy/index.js";
import { GetModelStorageOperation } from "~/features/shared/storageOperations/index.js";
import { ListModelsStorageOperation } from "~/features/shared/storageOperations/index.js";
import type { StorageCmsModel } from "~/types/index.js";

/* Models defined in code aren't stored, so every storage has them already. */
class StoredModelsReaderImpl implements TenantDataReader.Interface<StorageCmsModel> {
    public readonly kind = CMS_MODELS;

    public constructor(
        private readonly listModels: ListModelsStorageOperation.Interface,
        private readonly getModel: GetModelStorageOperation.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read(
        params: TenantDataReader.Params
    ): Promise<TenantDataReader.Page<StorageCmsModel>> {
        const models = await this.listModels.execute({
            where: { tenant: this.scopeTenant.getId() }
        });
        const records = models.map(model =>
            TenantDataRecord.single(this.kind, model.modelId, model)
        );
        return TenantDataPage.ofList(records, params);
    }

    public async find({
        keys
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<StorageCmsModel>[]> {
        const tenant = this.scopeTenant.getId();
        const found = await Promise.all(
            keys.map(modelId => this.getModel.execute({ modelId, tenant }))
        );
        return found
            .filter(item => item !== null)
            .map(item => TenantDataRecord.single(this.kind, item.modelId, item));
    }
}

export const StoredModelsReader = TenantDataReader.createImplementation({
    implementation: StoredModelsReaderImpl,
    dependencies: [ListModelsStorageOperation, GetModelStorageOperation, ScopeTenant]
});
