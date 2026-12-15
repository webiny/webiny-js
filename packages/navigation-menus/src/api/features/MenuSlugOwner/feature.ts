import { createFeature } from "@webiny/feature/api";
import { MenuSlugOwnerRepository } from "./MenuSlugOwnerRepository.js";

export const MenuSlugOwnerFeature = createFeature({
    name: "NavigationMenus/MenuSlugOwner",
    register(container) {
        container.register(MenuSlugOwnerRepository).inSingletonScope();
    }
});
