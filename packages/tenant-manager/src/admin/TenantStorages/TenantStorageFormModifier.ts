import { reaction } from "mobx";
import { ContentEntryFormModelModifier } from "@webiny/app-headless-cms/presentation/contentEntries/form/abstractions.js";
import type { IField } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

/** `form.field()` throws for a name the form doesn't have (the picker is off). */
const findField = (form: IFormModel, name: string): IField | null => {
    try {
        return form.field(name);
    } catch {
        return null;
    }
};

/**
 * A tenant's storage is chosen before it's installed: once it is, the Tenant form shows it
 * read-only. The form is built before the entry's values are set, so the field follows the entry's
 * `isInstalled` as it changes. The API refuses a changed storage either way.
 */
class TenantStorageFormModifierImpl implements ContentEntryFormModelModifier.Interface {
    modifyForm(form: IFormModel, model: CmsModel): void {
        if (model.modelId !== TENANT_MODEL_ID) {
            return;
        }
        const storage = findField(form, "extensions.storage");
        const isInstalled = findField(form, "isInstalled");
        if (!storage || !isInstalled) {
            return;
        }

        reaction(
            () => isInstalled.getValue() === true,
            installed => storage.setDisabled(installed),
            { fireImmediately: true }
        );
    }
}

export const TenantStorageFormModifier = ContentEntryFormModelModifier.createImplementation({
    implementation: TenantStorageFormModifierImpl,
    dependencies: []
});
