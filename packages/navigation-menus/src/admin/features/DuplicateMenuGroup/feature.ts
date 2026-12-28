import { createFeature } from "@webiny/feature/admin";
import { DuplicateMenuGroupUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { DuplicateMenuGroupUseCase } from "./DuplicateMenuGroupUseCase.js";
import { DuplicateMenuGroupRepository } from "./DuplicateMenuGroupRepository.js";
import { DuplicateMenuGroupGateway } from "./DuplicateMenuGroupGateway.js";

export const DuplicateMenuGroupFeature = createFeature({
    name: "NavigationMenus/DuplicateMenuGroup",
    register(container) {
        container.register(DuplicateMenuGroupUseCase);
        container.register(DuplicateMenuGroupRepository).inSingletonScope();
        container.register(DuplicateMenuGroupGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
