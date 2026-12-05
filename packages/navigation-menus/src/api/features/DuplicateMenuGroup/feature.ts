import { createFeature } from "@webiny/feature/api";
import { DuplicateMenuGroupUseCase } from "./DuplicateMenuGroupUseCase.js";

export const DuplicateMenuGroupFeature = createFeature({
    name: "NavigationMenus/DuplicateMenuGroup",
    register(container) {
        container.register(DuplicateMenuGroupUseCase);
    }
});
