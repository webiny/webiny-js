import { createFeature } from "@webiny/feature/admin";
import { RebuildMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { RebuildMenuUseCase } from "./RebuildMenuUseCase.js";
import { RebuildMenuGateway } from "./RebuildMenuGateway.js";

export const RebuildMenuFeature = createFeature({
    name: "NavigationMenus/RebuildMenu",
    register(container) {
        container.register(RebuildMenuUseCase);
        container.register(RebuildMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
