import { createFeature } from "@webiny/feature/api";
import { NodeTypeRegistry } from "./NodeTypeRegistry.js";

export const NodeTypeRegistryFeature = createFeature({
    name: "NodeTypeRegistry",
    register(container) {
        container.register(NodeTypeRegistry).inSingletonScope();
    }
});
