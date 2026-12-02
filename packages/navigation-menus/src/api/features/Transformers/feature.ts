import { createFeature } from "@webiny/feature/api";
import { NavigationMenuTransformer } from "./NavigationMenuTransformer.js";
import { NavigationMenuGroupTransformer } from "./NavigationMenuGroupTransformer.js";
import { NavigationMenuSettingsTransformer } from "./NavigationMenuSettingsTransformer.js";

export const NavigationMenuTransformersFeature = createFeature({
    name: "NavigationMenus/Transformers",
    register(container) {
        container.register(NavigationMenuTransformer).inSingletonScope();
        container.register(NavigationMenuGroupTransformer).inSingletonScope();
        container.register(NavigationMenuSettingsTransformer).inSingletonScope();
    }
});
