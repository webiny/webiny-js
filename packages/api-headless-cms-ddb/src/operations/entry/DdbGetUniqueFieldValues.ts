import WebinyError from "@webiny/error";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryStorageOperationsGetUniqueFieldValuesParams } from "@webiny/api-headless-cms/types/index.js";
import { GetUniqueFieldValuesStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/GetUniqueFieldValuesStorageOperation.js";
import { ListEntriesStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/ListEntriesStorageOperation.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { aggregateUniqueFieldValues } from "@webiny/api-headless-cms-storage";

const MAX_LIST_LIMIT = 1000000;

class DdbGetUniqueFieldValuesImpl implements GetUniqueFieldValuesStorageOperation.Interface {
    constructor(
        private listEntries: ListEntriesStorageOperation.Interface,
        private scopeTenant: ScopeTenant.Interface
    ) {}

    async execute(model: CmsModel, params: CmsEntryStorageOperationsGetUniqueFieldValuesParams) {
        this.scopeTenant.getId();
        const { where, fieldId } = params;

        const field = model.fields.find(f => f.fieldId === fieldId);
        if (!field) {
            throw new WebinyError(
                `Could not find field with given "fieldId" value.`,
                "FIELD_NOT_FOUND",
                { fieldId }
            );
        }

        const { items } = await this.listEntries.execute(model, {
            where,
            limit: MAX_LIST_LIMIT
        });

        return aggregateUniqueFieldValues(items, field.fieldId);
    }
}

export const DdbGetUniqueFieldValues = GetUniqueFieldValuesStorageOperation.createImplementation({
    implementation: DdbGetUniqueFieldValuesImpl,
    dependencies: [ListEntriesStorageOperation, ScopeTenant]
});
