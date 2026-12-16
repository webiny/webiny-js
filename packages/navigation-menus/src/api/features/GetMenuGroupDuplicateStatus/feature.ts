import { createFeature } from "@webiny/feature/api";
import { GetMenuGroupDuplicateStatusUseCase } from "./GetMenuGroupDuplicateStatusUseCase.js";

export const GetMenuGroupDuplicateStatusFeature = createFeature({
    name: "NavigationMenus/GetMenuGroupDuplicateStatus",
    register(container) {
        container.register(GetMenuGroupDuplicateStatusUseCase);
    }
});
