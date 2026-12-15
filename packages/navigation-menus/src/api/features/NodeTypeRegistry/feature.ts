import { createFeature } from "@webiny/feature/api";
import { NodeTypeRegistry } from "./NodeTypeRegistry.js";

export const NodeTypeRegistryFeature = createFeature({
    name: "NavigationMenus/NodeTypeRegistry",
    register(container) {
        container.register(NodeTypeRegistry).inSingletonScope();
    }
});
