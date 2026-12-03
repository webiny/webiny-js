import { createFeature } from "@webiny/feature/api";
import { ListPublishedPagesByEntryIdsRepository } from "./ListPublishedPagesByEntryIdsRepository.js";
import { ListPublishedPagesByEntryIdsUseCase } from "./ListPublishedPagesByEntryIdsUseCase.js";

export const ListPublishedPagesByEntryIdsFeature = createFeature({
    name: "NavigationMenusWb/ListPublishedPagesByEntryIds",
    register(container) {
        container.register(ListPublishedPagesByEntryIdsRepository).inSingletonScope();
        container.register(ListPublishedPagesByEntryIdsUseCase).inSingletonScope();
    }
});
