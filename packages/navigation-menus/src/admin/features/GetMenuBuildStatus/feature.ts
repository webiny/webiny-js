import { createFeature } from "@webiny/feature/admin";
import { GetMenuBuildStatusUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "./GetMenuBuildStatusUseCase.js";
import { GetMenuBuildStatusRepository } from "./GetMenuBuildStatusRepository.js";
import { GetMenuBuildStatusGateway } from "./GetMenuBuildStatusGateway.js";

export const GetMenuBuildStatusFeature = createFeature({
    name: "NavigationMenus/GetMenuBuildStatus",
    register(container) {
        container.register(GetMenuBuildStatusUseCase);
        container.register(GetMenuBuildStatusRepository).inSingletonScope();
        container.register(GetMenuBuildStatusGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
