import { createFeature } from "@webiny/feature/api";
import { MovedTaskGate } from "./MovedTaskGate.js";

export const MovedTaskGateFeature = createFeature({
    name: "MovedTaskGate",
    register(container) {
        container.register(MovedTaskGate);
    }
});
