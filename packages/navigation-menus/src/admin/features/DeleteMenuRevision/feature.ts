import { createFeature } from "@webiny/feature/admin";
import { DeleteMenuRevisionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteMenuRevisionUseCase } from "./DeleteMenuRevisionUseCase.js";
import { DeleteMenuRevisionGateway } from "./DeleteMenuRevisionGateway.js";

export const DeleteMenuRevisionFeature = createFeature({
    name: "NavigationMenus/DeleteMenuRevision",
    register(container) {
        container.register(DeleteMenuRevisionUseCase);
        container.register(DeleteMenuRevisionGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
