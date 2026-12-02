import { createFeature } from "@webiny/feature/api";
import { CreateMenuUseCase } from "./CreateMenuUseCase.js";
import { CreateMenuRepository } from "./CreateMenuRepository.js";

export const CreateMenuFeature = createFeature({
    name: "NavigationMenus/CreateMenu",
    register(container) {
        container.register(CreateMenuUseCase);
        container.register(CreateMenuRepository).inSingletonScope();
    }
});
