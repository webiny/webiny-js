import { createFeature } from "@webiny/feature/admin";
import { ListMenuSummariesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ListMenuSummariesUseCase } from "./ListMenuSummariesUseCase.js";
import { ListMenuSummariesRepository } from "./ListMenuSummariesRepository.js";
import { ListMenuSummariesGateway } from "./ListMenuSummariesGateway.js";

export const ListMenuSummariesFeature = createFeature({
    name: "NavigationMenus/ListMenuSummaries",
    register(container) {
        container.register(ListMenuSummariesUseCase);
        container.register(ListMenuSummariesRepository).inSingletonScope();
        container.register(ListMenuSummariesGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
