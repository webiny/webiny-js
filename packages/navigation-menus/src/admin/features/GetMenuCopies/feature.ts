import { createFeature } from "@webiny/feature/admin";
import { GetMenuCopiesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { GetMenuCopiesUseCase } from "./GetMenuCopiesUseCase.js";
import { GetMenuCopiesRepository } from "./GetMenuCopiesRepository.js";
import { GetMenuCopiesGateway } from "./GetMenuCopiesGateway.js";

export const GetMenuCopiesFeature = createFeature({
    name: "NavigationMenus/GetMenuCopies",
    register(container) {
        container.register(GetMenuCopiesUseCase);
        container.register(GetMenuCopiesRepository).inSingletonScope();
        container.register(GetMenuCopiesGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
