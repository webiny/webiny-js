import { createFeature } from "@webiny/feature/admin";
import { CheckMenuSlugUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CheckMenuSlugUseCase } from "./CheckMenuSlugUseCase.js";
import { CheckMenuSlugGateway } from "./CheckMenuSlugGateway.js";

export const CheckMenuSlugFeature = createFeature({
    name: "NavigationMenus/CheckMenuSlug",
    register(container) {
        container.register(CheckMenuSlugUseCase);
        container.register(CheckMenuSlugGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
