import { createFeature } from "@webiny/feature/admin";
import { UpdateMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { UpdateMenuUseCase } from "./UpdateMenuUseCase.js";
import { UpdateMenuRepository } from "./UpdateMenuRepository.js";
import { UpdateMenuGateway } from "./UpdateMenuGateway.js";

export const UpdateMenuFeature = createFeature({
    name: "NavigationMenus/UpdateMenu",
    register(container) {
        container.register(UpdateMenuUseCase);
        container.register(UpdateMenuRepository).inSingletonScope();
        container.register(UpdateMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
