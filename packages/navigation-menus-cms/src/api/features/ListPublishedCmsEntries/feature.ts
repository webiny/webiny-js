import { createFeature } from "@webiny/feature/api";
import { ListPublishedCmsEntriesRepository } from "./ListPublishedCmsEntriesRepository.js";
import { ListPublishedCmsEntriesUseCase } from "./ListPublishedCmsEntriesUseCase.js";

export const ListPublishedCmsEntriesFeature = createFeature({
    name: "NavigationMenusCms/ListPublishedCmsEntries",
    register(container) {
        container.register(ListPublishedCmsEntriesRepository).inSingletonScope();
        container.register(ListPublishedCmsEntriesUseCase).inSingletonScope();
    }
});
