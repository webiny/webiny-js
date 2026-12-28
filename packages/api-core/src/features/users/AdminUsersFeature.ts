import { createFeature } from "@webiny/feature/api";
import { AdminUsersRepository } from "./shared/AdminUsersRepository.js";
import { GetUserFeature } from "./GetUser/feature.js";
import { GetCurrentUserFeature } from "./GetCurrentUser/feature.js";
import { GetIdentityProfileFeature } from "./GetIdentityProfile/feature.js";
import { ListUsersFeature } from "./ListUsers/feature.js";
import { UserPermissionsProviderFeature } from "./UserPermissionsProvider/feature.js";
import { CreateUserFeature } from "./CreateUser/feature.js";
import { UpdateUserFeature } from "./UpdateUser/feature.js";
import { DeleteUserFeature } from "./DeleteUser/feature.js";
import { ListUserTeamsFeature } from "./ListUserTeams/feature.js";
import { AdminUsersStorageOperations } from "./shared/storageAbstractions.js";
import { ExternalIdpUserSyncFeature } from "./ExternalIdpUserSync/index.js";
import { NotifyUserChangeFeature } from "./NotifyUserChange/index.js";
import { UsersAiToolsFeature } from "./ai/feature.js";
import { FindUserRecordsFeature } from "./FindUserRecords/feature.js";
import { UserTenantsFeature } from "./UserTenants/feature.js";

/**
 * Omit the storage operations to register `AdminUsersStorageOperations` yourself (`ApiCoreFeature`
 * serves it from the tenant scope's core storage).
 */
export const AdminUsersFeature = createFeature<AdminUsersStorageOperations.Interface | undefined>({
    name: "AdminUsers",
    register(container, storageOperations) {
        // Register repository in singleton scope
        container.register(AdminUsersRepository).inSingletonScope();

        UserTenantsFeature.register(container);

        // Register all use cases
        GetUserFeature.register(container);
        GetCurrentUserFeature.register(container);
        GetIdentityProfileFeature.register(container);
        ListUsersFeature.register(container);
        UserPermissionsProviderFeature.register(container);
        ListUserTeamsFeature.register(container);
        CreateUserFeature.register(container);
        UpdateUserFeature.register(container);
        DeleteUserFeature.register(container);
        ExternalIdpUserSyncFeature.register(container);
        NotifyUserChangeFeature.register(container);
        UsersAiToolsFeature.register(container);
        FindUserRecordsFeature.register(container);

        // Legacy storage ops
        if (storageOperations) {
            container.registerInstance(AdminUsersStorageOperations, storageOperations);
        }
    }
});
