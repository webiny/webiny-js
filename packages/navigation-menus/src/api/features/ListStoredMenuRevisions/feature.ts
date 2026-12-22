import { createFeature } from "@webiny/feature/api";
import { ListStoredMenuRevisionsRepository } from "./ListStoredMenuRevisionsRepository.js";

export const ListStoredMenuRevisionsFeature = createFeature({
    name: "NavigationMenus/ListStoredMenuRevisions",
    register(container) {
        container.register(ListStoredMenuRevisionsRepository).inSingletonScope();
    }
});
