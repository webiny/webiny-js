import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantModelExtension } from "~/api/domain/TenantModelExtension.js";
import { TenantStorageChoice } from "~/shared/TenantStorageChoice.js";
import { TenantStorageLabel } from "~/shared/TenantStorageLabel.js";

/**
 * The storage a tenant is created on (`extensions.storage`), picked in root's Tenant Manager. The
 * form has the field only when the deploy declares more than one storage. A tenant runs on its core
 * `settings.storage`, not on this.
 *
 * The options are the deploy's storages, which are fixed per deploy. None is preselected: a person
 * picks one (the admin form requires it, see `TenantStorageFormModifier`, and installing a tenant
 * without one is refused). Retired ones are kept (labelled "(retired)") so a tenant already on one
 * still shows and validates. Placing a new tenant on a retired storage is refused when it's
 * installed.
 */
class TenantStorageModelExtension implements TenantModelExtension.Interface {
    constructor(private tenantStorages: TenantStorages.Interface) {}

    execute(extension: TenantModelExtension.Extension): void {
        const storages = this.tenantStorages.list();
        if (!TenantStorageChoice.among(storages).isNeeded()) {
            return;
        }

        const options = storages.map(storage => ({
            value: storage.id,
            label: TenantStorageLabel.from(storage).toString()
        }));

        extension
            .fields(fields => ({
                storage: fields
                    .text()
                    .label("Storage")
                    .description(
                        "Where the tenant's data is kept. Once the tenant is installed, it can only be changed in the tenants list, and only to a Postgres storage."
                    )
                    .predefinedValues(options)
                    .renderer("select")
            }))
            .layout(layout => {
                layout.addRow(["storage"]);
            });
    }
}

export const TenantStorageModelExtensionImpl = TenantModelExtension.createImplementation({
    implementation: TenantStorageModelExtension,
    dependencies: [TenantStorages]
});
