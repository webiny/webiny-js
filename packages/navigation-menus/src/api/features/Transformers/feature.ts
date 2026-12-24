import { createFeature } from "@webiny/feature/api";
import { NavigationMenuTransformer } from "./NavigationMenuTransformer/NavigationMenuTransformer.js";
import { NavigationMenuGroupTransformer } from "./NavigationMenuGroupTransformer/NavigationMenuGroupTransformer.js";
import { NavigationMenuSettingsTransformer } from "./NavigationMenuSettingsTransformer/NavigationMenuSettingsTransformer.js";
import { NavigationSettingsTransformer } from "./NavigationSettingsTransformer/NavigationSettingsTransformer.js";
import { NavigationMenuBuildTransformer } from "./NavigationMenuBuildTransformer/NavigationMenuBuildTransformer.js";
import { NavigationMenuGroupRequestTransformer } from "./NavigationMenuGroupRequestTransformer/NavigationMenuGroupRequestTransformer.js";
import { NavigationMenuGroupOwnerTransformer } from "./NavigationMenuGroupOwnerTransformer/NavigationMenuGroupOwnerTransformer.js";
import { NavigationMenuSyncStateTransformer } from "./NavigationMenuSyncStateTransformer/NavigationMenuSyncStateTransformer.js";
import { NavigationMenuWatchTransformer } from "./NavigationMenuWatchTransformer/NavigationMenuWatchTransformer.js";

export const NavigationMenuTransformersFeature = createFeature({
    name: "NavigationMenus/Transformers",
    register(container) {
        container.register(NavigationMenuTransformer).inSingletonScope();
        container.register(NavigationMenuGroupTransformer).inSingletonScope();
        container.register(NavigationMenuSettingsTransformer).inSingletonScope();
        container.register(NavigationSettingsTransformer).inSingletonScope();
        container.register(NavigationMenuBuildTransformer).inSingletonScope();
        container.register(NavigationMenuGroupRequestTransformer).inSingletonScope();
        container.register(NavigationMenuGroupOwnerTransformer).inSingletonScope();
        container.register(NavigationMenuSyncStateTransformer).inSingletonScope();
        container.register(NavigationMenuWatchTransformer).inSingletonScope();
    }
});
