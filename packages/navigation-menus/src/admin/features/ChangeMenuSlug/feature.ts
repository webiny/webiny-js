import { createFeature } from "@webiny/feature/admin";
import { ChangeMenuSlugUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ChangeMenuSlugUseCase } from "./ChangeMenuSlugUseCase.js";
import { ChangeMenuSlugRepository } from "./ChangeMenuSlugRepository.js";
import { ChangeMenuSlugGateway } from "./ChangeMenuSlugGateway.js";

export const ChangeMenuSlugFeature = createFeature({
    name: "NavigationMenus/ChangeMenuSlug",
    register(container) {
        container.register(ChangeMenuSlugUseCase);
        container.register(ChangeMenuSlugRepository).inSingletonScope();
        container.register(ChangeMenuSlugGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
