import { createFeature } from "@webiny/feature/admin";
import { ListNodeTypesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ListNodeTypesUseCase } from "./ListNodeTypesUseCase.js";
import { ListNodeTypesRepository } from "./ListNodeTypesRepository.js";
import { ListNodeTypesGateway } from "./ListNodeTypesGateway.js";

export const ListNodeTypesFeature = createFeature({
    name: "NavigationMenus/ListNodeTypes",
    register(container) {
        container.register(ListNodeTypesUseCase);
        container.register(ListNodeTypesRepository).inSingletonScope();
        container.register(ListNodeTypesGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
