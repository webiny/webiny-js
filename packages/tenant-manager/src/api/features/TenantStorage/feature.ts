import { createFeature } from "@webiny/feature/api";
import { TenantStorageModelExtensionImpl } from "./TenantStorageModelExtension.js";
import TenantStorageUpdatePolicy from "./TenantStorageUpdatePolicy.js";
import SetTenantStorageOnEntryBeforeCreateHandler from "./SetTenantStorageOnEntryBeforeCreateHandler.js";
import KeepTenantStorageOnEntryBeforeUpdateHandler from "./KeepTenantStorageOnEntryBeforeUpdateHandler.js";
import ListTenantStoragesUseCase from "./ListTenantStoragesUseCase.js";
import TenantEntryStorages from "./TenantEntryStorages.js";
import { GetEntriesByIdsWithTenantStorageDecorator } from "./decorators/GetEntriesByIdsWithTenantStorageDecorator.js";
import { GetLatestEntriesByIdsWithTenantStorageDecorator } from "./decorators/GetLatestEntriesByIdsWithTenantStorageDecorator.js";
import { ListLatestEntriesWithTenantStorageDecorator } from "./decorators/ListLatestEntriesWithTenantStorageDecorator.js";
import TenantStoragesSchema from "~/api/graphql/TenantStoragesSchema.js";

/**
 * The storage a tenant is created on. The picker (the model's `extensions.storage`) is there only
 * when the deploy declares more than one storage. Editing an installed tenant always keeps its storage:
 * `StorageCopyFeature` moves it.
 */
export const TenantStorageFeature = createFeature({
    name: "TenantManagerTenantStorage",
    register(container) {
        container.register(TenantStorageModelExtensionImpl);
        container.register(TenantStorageUpdatePolicy).inSingletonScope();
        container.register(SetTenantStorageOnEntryBeforeCreateHandler);
        container.register(KeepTenantStorageOnEntryBeforeUpdateHandler);
        container.register(ListTenantStoragesUseCase);
        container.register(TenantStoragesSchema);

        container.register(TenantEntryStorages).inSingletonScope();
        container.registerDecorator(GetEntriesByIdsWithTenantStorageDecorator);
        container.registerDecorator(GetLatestEntriesByIdsWithTenantStorageDecorator);
        container.registerDecorator(ListLatestEntriesWithTenantStorageDecorator);
    }
});
