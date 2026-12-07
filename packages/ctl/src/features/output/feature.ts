import { createFeature } from "@webiny/feature/api";
import { Output } from "./Output.js";

export const OutputFeature = createFeature({
    name: "Ctl/Output",
    register(container) {
        container.register(Output).inSingletonScope();
    }
});
