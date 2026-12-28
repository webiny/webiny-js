import { createFeature } from "@webiny/feature/api";
import { CheckMenuSlugUseCase } from "./CheckMenuSlugUseCase.js";

export const CheckMenuSlugFeature = createFeature({
    name: "NavigationMenus/CheckMenuSlug",
    register(container) {
        container.register(CheckMenuSlugUseCase);
    }
});
