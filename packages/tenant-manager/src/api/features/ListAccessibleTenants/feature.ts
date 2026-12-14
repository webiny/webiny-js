import { createFeature } from "@webiny/feature/api";
import ListAccessibleTenantsUseCase from "./ListAccessibleTenantsUseCase.js";
import ListAccessibleTenantsRepository from "./ListAccessibleTenantsRepository.js";

export const ListAccessibleTenantsFeature = createFeature({
    name: "TenantManagerListAccessibleTenants",
    register(container) {
        container.register(ListAccessibleTenantsUseCase);
        container.register(ListAccessibleTenantsRepository);
    }
});
