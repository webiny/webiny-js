import { createFeature } from "@webiny/feature/api";
import GetTenantModelUseCase from "./GetTenantModelUseCase.js";
import GetTenantModelRepository from "./GetTenantModelRepository.js";

export const GetTenantModelFeature = createFeature({
    name: "TenantManagerGetTenantModel",
    register(container) {
        container.register(GetTenantModelUseCase);
        container.register(GetTenantModelRepository).inSingletonScope();
    }
});
