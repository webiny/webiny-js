import { createFeature } from "@webiny/feature/api";
import { SyncCopyInBuild } from "./SyncCopyInBuild.js";

export const SyncCopyInBuildFeature = createFeature({
    name: "NavigationMenus/SyncCopyInBuild",
    register(container) {
        container.register(SyncCopyInBuild);
    }
});
