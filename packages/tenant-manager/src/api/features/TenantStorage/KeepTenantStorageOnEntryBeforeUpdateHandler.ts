import { EntryBeforeUpdateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/events.js";
import { DEFAULT_TENANT_STORAGE } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageLockedError } from "~/api/domain/errors.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

const storageOf = (values: Record<string, any>): string | null => {
    const storage = values.extensions?.storage;
    return typeof storage === "string" && storage.length > 0 ? storage : null;
};

/**
 * A tenant's storage is chosen before it's installed. Once it is, its data is on that storage, so
 * an update that names another one is refused. An update that doesn't name one (an input without
 * `extensions.storage`, or a form without the picker) keeps the stored value.
 */
class KeepTenantStorageOnEntryBeforeUpdateHandler implements EntryBeforeUpdateEventHandler.Interface {
    async handle(event: EntryBeforeUpdateEventHandler.Event): Promise<void> {
        const { entry, original, model } = event.payload;

        if (model.modelId !== TENANT_MODEL_ID) {
            return;
        }

        const stored = storageOf(original.values);
        const requested = storageOf(entry.values);

        if (requested === null) {
            if (stored !== null) {
                entry.values.extensions = { ...entry.values.extensions, storage: stored };
            }
            return;
        }

        // An entry without a value was installed on the default storage.
        const installedOn = stored ?? DEFAULT_TENANT_STORAGE;
        if (original.values.isInstalled === true && requested !== installedOn) {
            throw new TenantStorageLockedError(original.entryId);
        }
    }
}

export default EntryBeforeUpdateEventHandler.createImplementation({
    implementation: KeepTenantStorageOnEntryBeforeUpdateHandler,
    dependencies: []
});
