import { createFeature } from "@webiny/feature/api";
import { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { DefaultScopePasswordResetCodesRepository } from "./PasswordResetCodesRepository.js";
import { RootScopePasswordResetCodesRepository } from "./RootScopePasswordResetCodesRepository.js";

export const PasswordResetCodesRepositoryFeature = createFeature({
    name: "PasswordResetCodesRepository",
    register(container) {
        const [scope] = container.resolveAll(TenantScope);
        const [storages] = container.resolveAll(TenantStorages);
        // A container without tenant scopes (a test's) is on the default storage.
        if (!scope || !storages || storages.isDefault(scope.storage)) {
            container.register(DefaultScopePasswordResetCodesRepository).inSingletonScope();
            return;
        }
        container.register(RootScopePasswordResetCodesRepository).inSingletonScope();
    }
});
