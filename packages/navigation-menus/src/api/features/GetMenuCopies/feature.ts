import { createFeature } from "@webiny/feature/api";
import { GetMenuCopiesUseCase } from "./GetMenuCopiesUseCase.js";

export const GetMenuCopiesFeature = createFeature({
    name: "NavigationMenus/GetMenuCopies",
    register(container) {
        container.register(GetMenuCopiesUseCase);
    }
});
