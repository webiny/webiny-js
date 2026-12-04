import { createFeature } from "@webiny/feature/api";
import { CreateMenuCopyUseCase } from "./CreateMenuCopyUseCase.js";

export const CreateMenuCopyFeature = createFeature({
    name: "NavigationMenus/CreateMenuCopy",
    register(container) {
        container.register(CreateMenuCopyUseCase);
    }
});
