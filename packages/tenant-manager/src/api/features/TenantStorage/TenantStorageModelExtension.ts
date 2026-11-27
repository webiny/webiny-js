import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { TenantModelExtension } from "~/api/domain/TenantModelExtension.js";
import { PER_TENANT_STORAGE_FLAG, TENANT_STORAGE_RENDERER } from "~/shared/constants.js";

declare module "@webiny/api-headless-cms/features/modelBuilder/fields/DataFieldBuilder.js" {
    interface IFieldRendererRegistry {
        /** The Tenant Manager's storage picker: the storages a new tenant can be placed on. */
        tenantStorage: {
            fieldType: "text";
            settings: undefined;
        };
    }
}

/**
 * The storage a tenant is created on (`extensions.storage`), picked in root's Tenant Manager. Only
 * with `perTenantStorage` on: without it, the form has no picker and every new tenant goes on the
 * default storage. The flag only hides the field: a tenant already on another storage keeps running
 * there, because it runs on its core `settings.storage`, not on this.
 */
class TenantStorageModelExtension implements TenantModelExtension.Interface {
    constructor(private featureFlags: FeatureFlags.Interface) {}

    execute(extension: TenantModelExtension.Extension): void {
        if (!this.featureFlags.get().isEnabled(PER_TENANT_STORAGE_FLAG)) {
            return;
        }

        extension
            .fields(fields => ({
                storage: fields
                    .text()
                    .label("Storage")
                    .description(
                        "Where the tenant's data is kept. It can't be changed once the tenant is installed."
                    )
                    .renderer(TENANT_STORAGE_RENDERER)
            }))
            .layout(layout => {
                layout.addRow(["storage"]);
            });
    }
}

export const TenantStorageModelExtensionImpl = TenantModelExtension.createImplementation({
    implementation: TenantStorageModelExtension,
    dependencies: [FeatureFlags]
});
