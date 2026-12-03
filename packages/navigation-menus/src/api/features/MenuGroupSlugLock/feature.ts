import { createFeature } from "@webiny/feature/api";
import { UnlockedMenuGroupSlugLock } from "./UnlockedMenuGroupSlugLock.js";

export const MenuGroupSlugLockFeature = createFeature({
    name: "NavigationMenus/MenuGroupSlugLock",
    register(container) {
        container.register(UnlockedMenuGroupSlugLock);
    }
});
