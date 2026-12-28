import { createFeature } from "@webiny/feature/api";
import { ListPublishedMenusRepository } from "./ListPublishedMenusRepository.js";

export const ListPublishedMenusFeature = createFeature({
    name: "NavigationMenus/ListPublishedMenus",
    register(container) {
        container.register(ListPublishedMenusRepository).inSingletonScope();
    }
});
