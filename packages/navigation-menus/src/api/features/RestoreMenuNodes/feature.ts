import { createFeature } from "@webiny/feature/api";
import { RestoreMenuNodesUseCase } from "./RestoreMenuNodesUseCase.js";

export const RestoreMenuNodesFeature = createFeature({
    name: "NavigationMenus/RestoreMenuNodes",
    register(container) {
        container.register(RestoreMenuNodesUseCase);
    }
});
