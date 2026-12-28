import { createFeature } from "@webiny/feature/api";
import { ListMenuRevisionsUseCase } from "./ListMenuRevisionsUseCase.js";

export const ListMenuRevisionsFeature = createFeature({
    name: "NavigationMenus/ListMenuRevisions",
    register(container) {
        container.register(ListMenuRevisionsUseCase);
    }
});
