import { createFeature } from "@webiny/feature/admin";
import { UnpublishMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UnpublishMenuUseCase } from "./UnpublishMenuUseCase.js";
import { UnpublishMenuGateway } from "./UnpublishMenuGateway.js";

export const UnpublishMenuFeature = createFeature({
    name: "NavigationMenus/UnpublishMenu",
    register(container) {
        container.register(UnpublishMenuUseCase);
        container.register(UnpublishMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
