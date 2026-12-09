import { createFeature } from "@webiny/feature/api";
import { MenuGroupRepository } from "./MenuGroupRepository.js";

export const MenuGroupsFeature = createFeature({
    name: "NavigationMenus/MenuGroups",
    register(container) {
        container.register(MenuGroupRepository).inSingletonScope();
    }
});
