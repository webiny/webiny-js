import { createFeature } from "@webiny/feature/admin";
import { GetMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { GetMenuUseCase } from "./GetMenuUseCase.js";
import { GetMenuRepository } from "./GetMenuRepository.js";
import { GetMenuGateway } from "./GetMenuGateway.js";

export const GetMenuFeature = createFeature({
    name: "NavigationMenus/GetMenu",
    register(container) {
        container.register(GetMenuUseCase);
        container.register(GetMenuRepository).inSingletonScope();
        container.register(GetMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
