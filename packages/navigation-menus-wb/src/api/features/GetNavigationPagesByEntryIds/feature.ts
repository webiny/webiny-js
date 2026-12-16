import { createFeature } from "@webiny/feature/api";
import { GetNavigationPagesByEntryIdsRepository } from "./GetNavigationPagesByEntryIdsRepository.js";
import { GetNavigationPagesByEntryIdsUseCase } from "./GetNavigationPagesByEntryIdsUseCase.js";

export const GetNavigationPagesByEntryIdsFeature = createFeature({
    name: "NavigationMenusWb/GetNavigationPagesByEntryIds",
    register(container) {
        // Transient, as Website Builder registers `ListPagesUseCase`.
        container.register(GetNavigationPagesByEntryIdsRepository);
        container.register(GetNavigationPagesByEntryIdsUseCase);
    }
});
