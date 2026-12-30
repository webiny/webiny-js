import { createFeature } from "@webiny/feature/admin";
import { DeleteMenuRevisionUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { DeleteMenuRevisionUseCase } from "./DeleteMenuRevisionUseCase.js";
import { DeleteMenuRevisionRepository } from "./DeleteMenuRevisionRepository.js";
import { DeleteMenuRevisionGateway } from "./DeleteMenuRevisionGateway.js";

export const DeleteMenuRevisionFeature = createFeature({
    name: "NavigationMenus/DeleteMenuRevision",
    register(container) {
        container.register(DeleteMenuRevisionUseCase);
        container.register(DeleteMenuRevisionRepository).inSingletonScope();
        container.register(DeleteMenuRevisionGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
