import { createFeature } from "@webiny/feature/api";
import { ListPublishedCmsEntriesByIdsRepository } from "./ListPublishedCmsEntriesByIdsRepository.js";
import { ListPublishedCmsEntriesByIdsUseCase } from "./ListPublishedCmsEntriesByIdsUseCase.js";

export const ListPublishedCmsEntriesByIdsFeature = createFeature({
    name: "NavigationMenusCms/ListPublishedCmsEntriesByIds",
    register(container) {
        container.register(ListPublishedCmsEntriesByIdsRepository).inSingletonScope();
        container.register(ListPublishedCmsEntriesByIdsUseCase).inSingletonScope();
    }
});
