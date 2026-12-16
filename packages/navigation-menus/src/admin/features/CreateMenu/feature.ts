import { createFeature } from "@webiny/feature/admin";
import { CreateMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { CreateMenuUseCase } from "./CreateMenuUseCase.js";
import { CreateMenuRepository } from "./CreateMenuRepository.js";
import { CreateMenuGateway } from "./CreateMenuGateway.js";

export const CreateMenuFeature = createFeature({
    name: "NavigationMenus/CreateMenu",
    register(container) {
        container.register(CreateMenuUseCase);
        container.register(CreateMenuRepository).inSingletonScope();
        container.register(CreateMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
