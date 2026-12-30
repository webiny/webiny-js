import { createFeature } from "@webiny/feature/admin";
import { DeleteMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { DeleteMenuUseCase } from "./DeleteMenuUseCase.js";
import { DeleteMenuRepository } from "./DeleteMenuRepository.js";
import { DeleteMenuGateway } from "./DeleteMenuGateway.js";

export const DeleteMenuFeature = createFeature({
    name: "NavigationMenus/DeleteMenu",
    register(container) {
        container.register(DeleteMenuUseCase);
        container.register(DeleteMenuRepository).inSingletonScope();
        container.register(DeleteMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
