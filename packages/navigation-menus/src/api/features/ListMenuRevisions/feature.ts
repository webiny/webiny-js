import { createFeature } from "@webiny/feature/api";
import { ListMenuRevisionsUseCase } from "./ListMenuRevisionsUseCase.js";
import { ListMenuRevisionsRepository } from "./ListMenuRevisionsRepository.js";

export const ListMenuRevisionsFeature = createFeature({
    name: "NavigationMenus/ListMenuRevisions",
    register(container) {
        container.register(ListMenuRevisionsUseCase);
        container.register(ListMenuRevisionsRepository).inSingletonScope();
    }
});
