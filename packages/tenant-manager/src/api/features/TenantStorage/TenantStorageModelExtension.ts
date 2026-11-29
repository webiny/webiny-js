import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantModelExtension } from "~/api/domain/TenantModelExtension.js";
import { TenantStorageLabel } from "~/shared/TenantStorageLabel.js";
import { PER_TENANT_STORAGE_FLAG } from "~/shared/constants.js";

/**
 * The storage a tenant is created on (`extensions.storage`), picked in root's Tenant Manager. Only
 * with `perTenantStorage` on: without it, the form has no Storage field and every new tenant goes on
 * the default storage. The flag only hides the field: a tenant already on another storage keeps
 * running there, because it runs on its core `settings.storage`, not on this.
 *
 * The options are the deploy's storages, which are fixed per deploy: the default one preselected,
 * retired ones kept (labelled "(retired)") so a tenant already on one still shows and validates.
 * Placing a new tenant on a retired storage is refused when it's installed.
 */
class TenantStorageModelExtension implements TenantModelExtension.Interface {
    constructor(
        private featureFlags: FeatureFlags.Interface,
        private tenantStorages: TenantStorages.Interface
    ) {}

    execute(extension: TenantModelExtension.Extension): void {
        if (!this.featureFlags.get().isEnabled(PER_TENANT_STORAGE_FLAG)) {
            return;
        }

        const storages = this.tenantStorages.list();
        const options = storages.map(storage => ({
            value: storage.id,
            label: TenantStorageLabel.from(storage).toString(),
            selected: storage.isDefault
        }));
        // The admin form preselects a field's `defaultValue`, not a `selected` option.
        const defaultStorage = storages.find(storage => storage.isDefault);

        extension
            .fields(fields => ({
                storage: fields
                    .text()
                    .label("Storage")
                    .description(
                        "Where the tenant's data is kept. It can't be changed once the tenant is installed."
                    )
                    .predefinedValues(options)
                    .defaultValue(defaultStorage?.id)
                    .renderer("select")
            }))
            .layout(layout => {
                layout.addRow(["storage"]);
            });
    }
}

export const TenantStorageModelExtensionImpl = TenantModelExtension.createImplementation({
    implementation: TenantStorageModelExtension,
    dependencies: [FeatureFlags, TenantStorages]
});
