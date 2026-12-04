import { createFeature } from "@webiny/feature/api";
import { ListPublishedPagesRepository } from "./ListPublishedPagesRepository.js";
import { ListPublishedPagesUseCase } from "./ListPublishedPagesUseCase.js";

export const ListPublishedPagesFeature = createFeature({
    name: "NavigationMenusWb/ListPublishedPages",
    register(container) {
        container.register(ListPublishedPagesRepository).inSingletonScope();
        container.register(ListPublishedPagesUseCase).inSingletonScope();
    }
});
