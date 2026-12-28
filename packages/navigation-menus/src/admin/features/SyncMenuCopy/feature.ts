import { createFeature } from "@webiny/feature/admin";
import { SyncMenuCopyUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { SyncMenuCopyUseCase } from "./SyncMenuCopyUseCase.js";
import { SyncMenuCopyRepository } from "./SyncMenuCopyRepository.js";
import { SyncMenuCopyGateway } from "./SyncMenuCopyGateway.js";

export const SyncMenuCopyFeature = createFeature({
    name: "NavigationMenus/SyncMenuCopy",
    register(container) {
        container.register(SyncMenuCopyUseCase);
        container.register(SyncMenuCopyRepository).inSingletonScope();
        container.register(SyncMenuCopyGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
