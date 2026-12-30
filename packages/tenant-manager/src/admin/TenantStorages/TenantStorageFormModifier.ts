import { reaction } from "mobx";
import { ContentEntryFormModelModifier } from "@webiny/app-headless-cms/presentation/contentEntries/form/abstractions.js";
import type { IField, IFormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantInstallStorage } from "~/shared/TenantInstallStorage.js";

/** `form.field()` throws for a name the form doesn't have (the deploy has one storage). */
const findField = (form: IFormModel, name: string): IField | null => {
    try {
        return form.field(name);
    } catch {
        return null;
    }
};

/**
 * Root picks the storage of a tenant it creates, before the tenant is installed: until then the
 * Tenant form requires one. After that, and for a tenant created by a sub-tenant (which goes on its
 * creator's storage), the form shows the storage read-only. The form is built before the entry's
 * values are set, so the field follows them as they change. The API refuses to change an installed
 * tenant's storage, or to install a tenant without one, either way.
 */
class TenantStorageFormModifierImpl implements ContentEntryFormModelModifier.Interface {
    modifyForm(form: IFormModel, model: CmsModel): void {
        if (model.modelId !== TENANT_MODEL_ID) {
            return;
        }
        const storage = findField(form, "extensions.storage");
        const isInstalled = findField(form, "isInstalled");
        const parent = findField(form, "parent");
        if (!storage || !isInstalled || !parent) {
            return;
        }

        const isStillToBePicked = () =>
            TenantInstallStorage.isStillToBePicked({
                parent: parent.getValue() as string | null | undefined,
                isInstalled: isInstalled.getValue() === true
            });

        storage.addRequiredWhen(isStillToBePicked, "Select a storage.");
        reaction(isStillToBePicked, toBePicked => storage.setDisabled(!toBePicked), {
            fireImmediately: true
        });
    }
}

export const TenantStorageFormModifier = ContentEntryFormModelModifier.createImplementation({
    implementation: TenantStorageFormModifierImpl,
    dependencies: []
});
