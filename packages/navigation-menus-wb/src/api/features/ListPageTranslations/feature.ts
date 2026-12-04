import { createFeature } from "@webiny/feature/api";
import { ListPageTranslationsRepository } from "./ListPageTranslationsRepository.js";
import { ListPageTranslationsUseCase } from "./ListPageTranslationsUseCase.js";

export const ListPageTranslationsFeature = createFeature({
    name: "NavigationMenusWb/ListPageTranslations",
    register(container) {
        container.register(ListPageTranslationsRepository).inSingletonScope();
        container.register(ListPageTranslationsUseCase).inSingletonScope();
    }
});
