import { createFeature } from "@webiny/feature/admin";
import { ListNodeFieldsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ListNodeFieldsUseCase } from "./ListNodeFieldsUseCase.js";
import { ListNodeFieldsRepository } from "./ListNodeFieldsRepository.js";
import { ListNodeFieldsGateway } from "./ListNodeFieldsGateway.js";

export const ListNodeFieldsFeature = createFeature({
    name: "NavigationMenus/ListNodeFields",
    register(container) {
        container.register(ListNodeFieldsUseCase);
        container.register(ListNodeFieldsRepository).inSingletonScope();
        container.register(ListNodeFieldsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
