import { createFeature } from "@webiny/feature/admin";
import { PublishMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { PublishMenuUseCase } from "./PublishMenuUseCase.js";
import { PublishMenuRepository } from "./PublishMenuRepository.js";
import { PublishMenuGateway } from "./PublishMenuGateway.js";

export const PublishMenuFeature = createFeature({
    name: "NavigationMenus/PublishMenu",
    register(container) {
        container.register(PublishMenuUseCase);
        container.register(PublishMenuRepository).inSingletonScope();
        container.register(PublishMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
