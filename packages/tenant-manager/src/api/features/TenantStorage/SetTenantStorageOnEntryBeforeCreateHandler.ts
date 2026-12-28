import { EntryBeforeCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/events.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantEntryStorages } from "./abstractions.js";

/**
 * A tenant created by a sub-tenant goes on its creator's storage (see `TenantInstallStorage`). Its
 * entry names that storage from the start, whatever the input says, so root sees it and can save
 * the entry before the tenant is installed.
 */
class SetTenantStorageOnEntryBeforeCreateHandler
    implements EntryBeforeCreateEventHandler.Interface
{
    constructor(private tenantEntryStorages: TenantEntryStorages.Interface) {}

    async handle(event: EntryBeforeCreateEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;

        if (model.modelId !== TENANT_MODEL_ID) {
            return;
        }

        const result = await this.tenantEntryStorages.forNew(entry.values.parent);
        if (result.isFail()) {
            throw result.error;
        }

        const storage = result.value;
        if (storage) {
            entry.values.extensions = { ...entry.values.extensions, storage: storage.toString() };
        }
    }
}

export default EntryBeforeCreateEventHandler.createImplementation({
    implementation: SetTenantStorageOnEntryBeforeCreateHandler,
    dependencies: [TenantEntryStorages]
});
