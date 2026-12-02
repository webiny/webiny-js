import { createFeature } from "@webiny/feature/api";
import { ListMenusUseCase } from "./ListMenusUseCase.js";
import { ListMenusRepository } from "./ListMenusRepository.js";

export const ListMenusFeature = createFeature({
    name: "NavigationMenus/ListMenus",
    register(container) {
        container.register(ListMenusUseCase);
        container.register(ListMenusRepository).inSingletonScope();
    }
});
