import { createFeature } from "@webiny/feature/api";
import ListSwitcherTenantsUseCase from "./ListSwitcherTenantsUseCase.js";
import ListSwitcherTenantsRepository from "./ListSwitcherTenantsRepository.js";

export const ListSwitcherTenantsFeature = createFeature({
    name: "TenantManagerListSwitcherTenants",
    register(container) {
        container.register(ListSwitcherTenantsUseCase);
        container.register(ListSwitcherTenantsRepository);
    }
});
