import { createFeature } from "@webiny/feature/api";
import { MenuBuildRepository } from "./MenuBuildRepository.js";

export const MenuBuildsFeature = createFeature({
    name: "NavigationMenus/MenuBuilds",
    register(container) {
        container.register(MenuBuildRepository).inSingletonScope();
    }
});
