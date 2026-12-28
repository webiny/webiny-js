import { createFeature } from "@webiny/feature/api";
import { AddMovingTenantsUsers } from "./AddMovingTenantsUsers.js";
import { UserTenantsRepository } from "./UserTenantsRepository.js";

export const UserTenantsFeature = createFeature({
    name: "UserTenants",
    register(container) {
        container.register(UserTenantsRepository).inSingletonScope();
        container.register(AddMovingTenantsUsers).inSingletonScope();
    }
});
