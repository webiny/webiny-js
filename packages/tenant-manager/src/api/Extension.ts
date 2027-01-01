import { createFeature } from "@webiny/feature/api";
import TenantModel from "./domain/TenantModel.js";
import { CreateAndInstallTenantFeature } from "./features/CreateAndInstallTenant/feature.js";
import { CreateTenantFeature } from "./features/CreateTenant/feature.js";
import { DisableTenantFeature } from "./features/DisableTenant/feature.js";
import { EnableTenantFeature } from "./features/EnableTenant/feature.js";
import { GetTenantByIdFeature } from "./features/GetTenantById/feature.js";
import { GetCurrentTenantFeature } from "./features/GetCurrentTenant/feature.js";
import { ListAccessibleTenantsFeature } from "./features/ListAccessibleTenants/feature.js";
import { UpdateTenantFeature } from "./features/UpdateTenant/feature.js";
import { DeleteTenantOnEntryDeleteFeature } from "./features/DeleteTenantOnEntryDelete/feature.js";
import { SyncTenantOnEntryUpdateFeature } from "./features/SyncTenantOnEntryUpdate/feature.js";
import { DeleteTenantFeature } from "./features/DeleteTenant/feature.js";
import { TenantAccessFeature } from "./features/TenantAccess/feature.js";
import InstallTenantSchema from "./graphql/InstallTenantSchema.js";
import CreateTenantSchema from "./graphql/CreateTenantSchema.js";
import DisableTenantSchema from "./graphql/DisableTenantSchema.js";
import EnableTenantSchema from "./graphql/EnableTenantSchema.js";
import GetCurrentTenantSchema from "./graphql/GetCurrentTenantSchema.js";
import ListAccessibleTenantsSchema from "./graphql/ListAccessibleTenantsSchema.js";
import { AddCmsPermissionsFeature } from "~/api/features/AddCmsPermissions/feature.js";
import { GetTenantModelFeature } from "./features/GetTenantModel/feature.js";
import { TenantParentFeature } from "./features/TenantParent/feature.js";
import { ListTenantsFeature } from "./features/ListTenants/feature.js";
import { DeleteTenantEntryFeature } from "./features/DeleteTenantEntry/feature.js";
import ManageTenantsSchema from "./graphql/ManageTenantsSchema.js";
import { DataSyncFeature } from "./features/DataSync/feature.js";
import { TenantMoveFeature } from "./features/TenantMove/feature.js";
import { TenantStorageFeature } from "./features/TenantStorage/feature.js";

export const Extension = createFeature({
    name: "TenantManagement",
    register(container) {
        container.register(TenantModel);

        //GraphQL
        container.register(InstallTenantSchema);
        container.register(CreateTenantSchema);
        container.register(DisableTenantSchema);
        container.register(EnableTenantSchema);
        container.register(GetCurrentTenantSchema);
        container.register(ListAccessibleTenantsSchema);
        container.register(ManageTenantsSchema);

        // Features
        CreateAndInstallTenantFeature.register(container);
        CreateTenantFeature.register(container);
        DisableTenantFeature.register(container);
        EnableTenantFeature.register(container);
        GetTenantByIdFeature.register(container);
        GetCurrentTenantFeature.register(container);
        ListAccessibleTenantsFeature.register(container);
        UpdateTenantFeature.register(container);
        TenantAccessFeature.register(container);
        DeleteTenantFeature.register(container);
        DeleteTenantOnEntryDeleteFeature.register(container);
        SyncTenantOnEntryUpdateFeature.register(container);
        AddCmsPermissionsFeature.register(container);
        GetTenantModelFeature.register(container);
        TenantParentFeature.register(container);
        ListTenantsFeature.register(container);
        DeleteTenantEntryFeature.register(container);
        TenantStorageFeature.register(container);
        TenantMoveFeature.register(container);
        DataSyncFeature.register(container);
    }
});
