import { createFeature } from "@webiny/feature/admin";
import { GetMenuSourceChangesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { GetMenuSourceChangesUseCase } from "./GetMenuSourceChangesUseCase.js";
import { GetMenuSourceChangesRepository } from "./GetMenuSourceChangesRepository.js";
import { GetMenuSourceChangesGateway } from "./GetMenuSourceChangesGateway.js";

export const GetMenuSourceChangesFeature = createFeature({
    name: "NavigationMenus/GetMenuSourceChanges",
    register(container) {
        container.register(GetMenuSourceChangesUseCase);
        container.register(GetMenuSourceChangesRepository).inSingletonScope();
        container.register(GetMenuSourceChangesGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
