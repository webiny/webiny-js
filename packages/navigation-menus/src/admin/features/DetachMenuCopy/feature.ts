import { createFeature } from "@webiny/feature/admin";
import { DetachMenuCopyUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { DetachMenuCopyUseCase } from "./DetachMenuCopyUseCase.js";
import { DetachMenuCopyRepository } from "./DetachMenuCopyRepository.js";
import { DetachMenuCopyGateway } from "./DetachMenuCopyGateway.js";

export const DetachMenuCopyFeature = createFeature({
    name: "NavigationMenus/DetachMenuCopy",
    register(container) {
        container.register(DetachMenuCopyUseCase);
        container.register(DetachMenuCopyRepository).inSingletonScope();
        container.register(DetachMenuCopyGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
