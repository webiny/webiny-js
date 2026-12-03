import { createFeature } from "@webiny/feature/api";
import { StopMenuBuildUseCase } from "./StopMenuBuildUseCase.js";

export const StopMenuBuildFeature = createFeature({
    name: "NavigationMenus/StopMenuBuild",
    register(container) {
        container.register(StopMenuBuildUseCase);
    }
});
