import { createFeature } from "@webiny/feature/api";
import { NavigationMenuTransformer } from "./NavigationMenuTransformer/NavigationMenuTransformer.js";
import { NavigationMenuGroupTransformer } from "./NavigationMenuGroupTransformer/NavigationMenuGroupTransformer.js";
import { NavigationMenuSettingsTransformer } from "./NavigationMenuSettingsTransformer/NavigationMenuSettingsTransformer.js";
import { NavigationSettingsTransformer } from "./NavigationSettingsTransformer/NavigationSettingsTransformer.js";

export const NavigationMenuTransformersFeature = createFeature({
    name: "NavigationMenus/Transformers",
    register(container) {
        container.register(NavigationMenuTransformer).inSingletonScope();
        container.register(NavigationMenuGroupTransformer).inSingletonScope();
        container.register(NavigationMenuSettingsTransformer).inSingletonScope();
        container.register(NavigationSettingsTransformer).inSingletonScope();
    }
});
