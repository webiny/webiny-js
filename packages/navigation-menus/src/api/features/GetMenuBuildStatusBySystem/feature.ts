import { createFeature } from "@webiny/feature/api";
import { GetMenuBuildStatusBySystemUseCase } from "./GetMenuBuildStatusBySystemUseCase.js";

export const GetMenuBuildStatusBySystemFeature = createFeature({
    name: "NavigationMenus/GetMenuBuildStatusBySystem",
    register(container) {
        container.register(GetMenuBuildStatusBySystemUseCase);
    }
});
