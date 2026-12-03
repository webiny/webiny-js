import { createFeature } from "@webiny/feature/api";
import { GetMenuBuildStatusUseCase } from "./GetMenuBuildStatusUseCase.js";

export const GetMenuBuildStatusFeature = createFeature({
    name: "NavigationMenus/GetMenuBuildStatus",
    register(container) {
        container.register(GetMenuBuildStatusUseCase);
    }
});
