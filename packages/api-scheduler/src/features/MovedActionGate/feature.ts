import { createFeature } from "@webiny/feature/api";
import { MovedActionGate } from "./MovedActionGate.js";

export const MovedActionGateFeature = createFeature({
    name: "MovedActionGate",
    register(container) {
        container.register(MovedActionGate);
    }
});
