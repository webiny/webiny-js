import { createFeature } from "@webiny/feature/api";
import { GetMenuGroupSlugLockUseCase } from "./GetMenuGroupSlugLockUseCase.js";

export const GetMenuGroupSlugLockFeature = createFeature({
    name: "NavigationMenus/GetMenuGroupSlugLock",
    register(container) {
        container.register(GetMenuGroupSlugLockUseCase);
    }
});
