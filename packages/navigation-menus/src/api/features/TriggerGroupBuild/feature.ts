import { createFeature } from "@webiny/feature/api";
import { TriggerGroupBuild } from "./TriggerGroupBuild.js";

export const TriggerGroupBuildFeature = createFeature({
    name: "NavigationMenus/TriggerGroupBuild",
    register(container) {
        container.register(TriggerGroupBuild).inSingletonScope();
    }
});
