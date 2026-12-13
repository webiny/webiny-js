import { createFeature } from "@webiny/feature/api";
import { SearchNavigationPagesRepository } from "./SearchNavigationPagesRepository.js";
import { SearchNavigationPagesUseCase } from "./SearchNavigationPagesUseCase.js";

export const SearchNavigationPagesFeature = createFeature({
    name: "NavigationMenusWb/SearchNavigationPages",
    register(container) {
        // Transient, as Website Builder registers `ListPagesUseCase`.
        container.register(SearchNavigationPagesRepository);
        container.register(SearchNavigationPagesUseCase);
    }
});
