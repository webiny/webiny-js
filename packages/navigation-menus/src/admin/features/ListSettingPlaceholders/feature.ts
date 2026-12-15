import { createFeature } from "@webiny/feature/admin";
import { ListSettingPlaceholdersUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ListSettingPlaceholdersUseCase } from "./ListSettingPlaceholdersUseCase.js";
import { ListSettingPlaceholdersGateway } from "./ListSettingPlaceholdersGateway.js";

/**
 * The repository (and its cache) is registered `.inSingletonScope()` by the screens that use the use case,
 * so each screen visit owns one cache.
 */
export const ListSettingPlaceholdersFeature = createFeature({
    name: "NavigationMenus/ListSettingPlaceholders",
    register(container) {
        container.register(ListSettingPlaceholdersUseCase);
        container.register(ListSettingPlaceholdersGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
