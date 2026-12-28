import { createFeature } from "@webiny/feature/admin";
import { PreviewMenuCopyUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { PreviewMenuCopyUseCase } from "./PreviewMenuCopyUseCase.js";
import { PreviewMenuCopyRepository } from "./PreviewMenuCopyRepository.js";
import { PreviewMenuCopyGateway } from "./PreviewMenuCopyGateway.js";

export const PreviewMenuCopyFeature = createFeature({
    name: "NavigationMenus/PreviewMenuCopy",
    register(container) {
        container.register(PreviewMenuCopyUseCase);
        container.register(PreviewMenuCopyRepository).inSingletonScope();
        container.register(PreviewMenuCopyGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
