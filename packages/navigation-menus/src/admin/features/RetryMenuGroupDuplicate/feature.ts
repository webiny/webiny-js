import { createFeature } from "@webiny/feature/admin";
import { RetryMenuGroupDuplicateUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { RetryMenuGroupDuplicateUseCase } from "./RetryMenuGroupDuplicateUseCase.js";
import { RetryMenuGroupDuplicateRepository } from "./RetryMenuGroupDuplicateRepository.js";
import { RetryMenuGroupDuplicateGateway } from "./RetryMenuGroupDuplicateGateway.js";

export const RetryMenuGroupDuplicateFeature = createFeature({
    name: "NavigationMenus/RetryMenuGroupDuplicate",
    register(container) {
        container.register(RetryMenuGroupDuplicateUseCase);
        container.register(RetryMenuGroupDuplicateRepository).inSingletonScope();
        container.register(RetryMenuGroupDuplicateGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
