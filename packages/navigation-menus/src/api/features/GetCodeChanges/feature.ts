import { createFeature } from "@webiny/feature/api";
import { GetCodeChangesUseCase } from "./GetCodeChangesUseCase.js";

export const GetCodeChangesFeature = createFeature({
    name: "NavigationMenus/GetCodeChanges",
    register(container) {
        container.register(GetCodeChangesUseCase);
    }
});
