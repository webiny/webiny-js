import { createFeature } from "@webiny/feature/api";
import { MenuRevisionTreesRepository } from "./MenuRevisionTreesRepository.js";

export const MenuRevisionTreesFeature = createFeature({
    name: "NavigationMenus/MenuRevisionTrees",
    register(container) {
        container.register(MenuRevisionTreesRepository).inSingletonScope();
    }
});
