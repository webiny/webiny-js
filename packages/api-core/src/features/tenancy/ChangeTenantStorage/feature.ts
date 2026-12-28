import { createFeature } from "@webiny/feature/api";
import { ChangeTenantStorageRepository } from "./ChangeTenantStorageRepository.js";
import { ChangeTenantStorageUseCase } from "./ChangeTenantStorageUseCase.js";

export const ChangeTenantStorageFeature = createFeature({
    name: "ChangeTenantStorage",
    register(container) {
        container.register(ChangeTenantStorageUseCase);
        container.register(ChangeTenantStorageRepository).inSingletonScope();
    }
});
