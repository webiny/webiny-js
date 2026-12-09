import { createFeature } from "@webiny/feature/api";
import { EverBuiltMenuGroupSlugLock } from "./EverBuiltMenuGroupSlugLock.js";

export const MenuGroupSlugLockFeature = createFeature({
    name: "NavigationMenus/MenuGroupSlugLock",
    register(container) {
        container.register(EverBuiltMenuGroupSlugLock);
    }
});
