import { createFeature } from "@webiny/feature/admin";
import { LoadMenuEditorUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { LoadMenuEditorUseCase } from "./LoadMenuEditorUseCase.js";
import { LoadMenuEditorRepository } from "./LoadMenuEditorRepository.js";
import { LoadMenuEditorGateway } from "./LoadMenuEditorGateway.js";

export const LoadMenuEditorFeature = createFeature({
    name: "NavigationMenus/LoadMenuEditor",
    register(container) {
        container.register(LoadMenuEditorUseCase);
        container.register(LoadMenuEditorRepository).inSingletonScope();
        container.register(LoadMenuEditorGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
