import { createFeature } from "@webiny/feature/api";
import { LoopbackListener } from "./LoopbackListener.js";

export const LoopbackFeature = createFeature({
    name: "Ctl/Loopback",
    register(container) {
        container.register(LoopbackListener).inSingletonScope();
    }
});
