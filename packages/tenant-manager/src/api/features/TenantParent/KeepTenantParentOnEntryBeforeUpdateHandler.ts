import { EntryBeforeUpdateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/events.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

/** A tenant's parent and path are set when its entry is created, and an update changes neither. */
class KeepTenantParentOnEntryBeforeUpdateHandler
    implements EntryBeforeUpdateEventHandler.Interface
{
    async handle(event: EntryBeforeUpdateEventHandler.Event): Promise<void> {
        const { entry, original, model } = event.payload;

        if (model.modelId !== TENANT_MODEL_ID) {
            return;
        }

        entry.values.parent = original.values.parent ?? null;
        entry.values.path = original.values.path ?? null;
    }
}

export default EntryBeforeUpdateEventHandler.createImplementation({
    implementation: KeepTenantParentOnEntryBeforeUpdateHandler,
    dependencies: []
});
