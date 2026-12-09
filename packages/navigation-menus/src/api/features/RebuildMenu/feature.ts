import { createFeature } from "@webiny/feature/api";
import { RebuildMenuUseCase } from "./RebuildMenuUseCase.js";

export const RebuildMenuFeature = createFeature({
    name: "NavigationMenus/RebuildMenu",
    register(container) {
        container.register(RebuildMenuUseCase);
    }
});
