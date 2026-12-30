import { createFeature } from "@webiny/feature/api";
import { GetMenuSourceChangesUseCase } from "./GetMenuSourceChangesUseCase.js";

export const GetMenuSourceChangesFeature = createFeature({
    name: "NavigationMenus/GetMenuSourceChanges",
    register(container) {
        container.register(GetMenuSourceChangesUseCase);
    }
});
