import { createFeature } from "@webiny/feature/admin";
import { UnpublishMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { UnpublishMenuUseCase } from "./UnpublishMenuUseCase.js";
import { UnpublishMenuRepository } from "./UnpublishMenuRepository.js";
import { UnpublishMenuGateway } from "./UnpublishMenuGateway.js";

export const UnpublishMenuFeature = createFeature({
    name: "NavigationMenus/UnpublishMenu",
    register(container) {
        container.register(UnpublishMenuUseCase);
        container.register(UnpublishMenuRepository).inSingletonScope();
        container.register(UnpublishMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
