import { createFeature } from "@webiny/feature/api";
import { ScopeStorage } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { DefaultScopePasswordResetCodesRepository } from "./PasswordResetCodesRepository.js";
import { RootScopePasswordResetCodesRepository } from "./RootScopePasswordResetCodesRepository.js";

export const PasswordResetCodesRepositoryFeature = createFeature({
    name: "PasswordResetCodesRepository",
    register(container) {
        if (ScopeStorage.of(container).isDefault()) {
            container.register(DefaultScopePasswordResetCodesRepository).inSingletonScope();
            return;
        }
        container.register(RootScopePasswordResetCodesRepository).inSingletonScope();
    }
});
