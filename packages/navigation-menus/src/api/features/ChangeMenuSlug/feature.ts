import { createFeature } from "@webiny/feature/api";
import { ChangeMenuSlugUseCase } from "./ChangeMenuSlugUseCase.js";

export const ChangeMenuSlugFeature = createFeature({
    name: "NavigationMenus/ChangeMenuSlug",
    register(container) {
        container.register(ChangeMenuSlugUseCase);
    }
});
