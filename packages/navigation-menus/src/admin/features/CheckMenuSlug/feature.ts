import { createFeature } from "@webiny/feature/admin";
import { CheckMenuSlugUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { CheckMenuSlugUseCase } from "./CheckMenuSlugUseCase.js";
import { CheckMenuSlugRepository } from "./CheckMenuSlugRepository.js";
import { CheckMenuSlugGateway } from "./CheckMenuSlugGateway.js";

export const CheckMenuSlugFeature = createFeature({
    name: "NavigationMenus/CheckMenuSlug",
    register(container) {
        container.register(CheckMenuSlugUseCase);
        container.register(CheckMenuSlugRepository).inSingletonScope();
        container.register(CheckMenuSlugGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
