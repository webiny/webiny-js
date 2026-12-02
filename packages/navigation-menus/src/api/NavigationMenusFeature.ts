import { createFeature } from "@webiny/feature/api";
import { NavigationMenuPermissionsFeature } from "./features/NavigationMenuPermissions/feature.js";
import { NodeTypeRegistryFeature } from "./features/NodeTypeRegistry/feature.js";
import { GroupNodeType } from "./nodeTypes/GroupNodeType.js";
import { ExternalNodeType } from "./nodeTypes/ExternalNodeType.js";

export const NavigationMenusFeature = createFeature({
    name: "NavigationMenus",
    register(container) {
        NavigationMenuPermissionsFeature.register(container);
        container.register(GroupNodeType);
        container.register(ExternalNodeType);
        NodeTypeRegistryFeature.register(container);
    }
});
