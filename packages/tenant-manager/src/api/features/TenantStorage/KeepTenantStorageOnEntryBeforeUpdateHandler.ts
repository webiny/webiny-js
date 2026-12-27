import { EntryBeforeUpdateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/events.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantStorageUpdatePolicy } from "./abstractions.js";

/** Keeps an installed tenant on its storage: see `TenantStorageUpdatePolicy`. */
class KeepTenantStorageOnEntryBeforeUpdateHandler
    implements EntryBeforeUpdateEventHandler.Interface
{
    constructor(private policy: TenantStorageUpdatePolicy.Interface) {}

    async handle(event: EntryBeforeUpdateEventHandler.Event): Promise<void> {
        const { entry, original, model } = event.payload;

        if (model.modelId !== TENANT_MODEL_ID) {
            return;
        }

        const result = await this.policy.resolve({
            tenantId: original.entryId,
            isInstalled: original.values.isInstalled === true,
            stored: original.values.extensions?.storage,
            requested: entry.values.extensions?.storage
        });
        if (result.isFail()) {
            throw result.error;
        }

        const storage = result.value;
        if (storage) {
            entry.values.extensions = { ...entry.values.extensions, storage: storage.toString() };
        }
    }
}

export default EntryBeforeUpdateEventHandler.createImplementation({
    implementation: KeepTenantStorageOnEntryBeforeUpdateHandler,
    dependencies: [TenantStorageUpdatePolicy]
});
