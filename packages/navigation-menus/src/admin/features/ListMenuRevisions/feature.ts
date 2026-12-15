import { createFeature } from "@webiny/feature/admin";
import { ListMenuRevisionsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ListMenuRevisionsUseCase } from "./ListMenuRevisionsUseCase.js";
import { ListMenuRevisionsRepository } from "./ListMenuRevisionsRepository.js";
import { ListMenuRevisionsGateway } from "./ListMenuRevisionsGateway.js";

export const ListMenuRevisionsFeature = createFeature({
    name: "NavigationMenus/ListMenuRevisions",
    register(container) {
        container.register(ListMenuRevisionsUseCase);
        container.register(ListMenuRevisionsRepository).inSingletonScope();
        container.register(ListMenuRevisionsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
