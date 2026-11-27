import { createFeature } from "@webiny/feature/api";
import { TenantStorageModelExtensionImpl } from "./TenantStorageModelExtension.js";
import TenantStorageUpdatePolicy from "./TenantStorageUpdatePolicy.js";
import KeepTenantStorageOnEntryBeforeUpdateHandler from "./KeepTenantStorageOnEntryBeforeUpdateHandler.js";
import ListTenantStoragesUseCase from "./ListTenantStoragesUseCase.js";
import TenantStoragesSchema from "~/api/graphql/TenantStoragesSchema.js";

/**
 * The storage a tenant is created on. The picker (the model's `extensions.storage`) and the storages
 * query only with `perTenantStorage` on; an installed tenant's storage is kept either way.
 */
export const TenantStorageFeature = createFeature({
    name: "TenantManagerTenantStorage",
    register(container) {
        container.register(TenantStorageModelExtensionImpl);
        container.register(TenantStorageUpdatePolicy).inSingletonScope();
        container.register(KeepTenantStorageOnEntryBeforeUpdateHandler);
        container.register(ListTenantStoragesUseCase);
        container.register(TenantStoragesSchema);
    }
});
