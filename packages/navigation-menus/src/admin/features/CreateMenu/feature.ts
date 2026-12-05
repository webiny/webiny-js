import { createFeature } from "@webiny/feature/admin";
import { CreateMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateMenuUseCase } from "./CreateMenuUseCase.js";
import { CreateMenuGateway } from "./CreateMenuGateway.js";

export const CreateMenuFeature = createFeature({
    name: "NavigationMenus/CreateMenu",
    register(container) {
        container.register(CreateMenuUseCase);
        container.register(CreateMenuGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
