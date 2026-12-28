import { createFeature } from "@webiny/feature/api";
import { ListLatestMenusRepository } from "./ListLatestMenusRepository.js";

export const ListLatestMenusFeature = createFeature({
    name: "NavigationMenus/ListLatestMenus",
    register(container) {
        container.register(ListLatestMenusRepository).inSingletonScope();
    }
});
