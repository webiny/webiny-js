import { createFeature } from "@webiny/feature/api";
import { NodeFieldRegistry } from "./NodeFieldRegistry.js";

export const NodeFieldsFeature = createFeature({
    name: "NavigationMenus/NodeFields",
    register(container) {
        container.register(NodeFieldRegistry).inSingletonScope();
    }
});
