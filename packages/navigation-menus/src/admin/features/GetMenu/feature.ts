import { createFeature } from "@webiny/feature/admin";
import { GetMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetMenuUseCase } from "./GetMenuUseCase.js";
import { GetMenuGateway } from "./GetMenuGateway.js";

export const GetMenuFeature = createFeature({
    name: "NavigationMenus/GetMenu",
    register(container) {
        container.register(GetMenuUseCase);
        container.register(GetMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
