import { createFeature } from "@webiny/feature/admin";
import { CreateMenuCopyUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { CreateMenuCopyUseCase } from "./CreateMenuCopyUseCase.js";
import { CreateMenuCopyRepository } from "./CreateMenuCopyRepository.js";
import { CreateMenuCopyGateway } from "./CreateMenuCopyGateway.js";

export const CreateMenuCopyFeature = createFeature({
    name: "NavigationMenus/CreateMenuCopy",
    register(container) {
        container.register(CreateMenuCopyUseCase);
        container.register(CreateMenuCopyRepository).inSingletonScope();
        container.register(CreateMenuCopyGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
