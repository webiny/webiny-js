import { createFeature } from "@webiny/feature/api";
import { WebinyApi } from "./WebinyApi.js";

export const WebinyApiFeature = createFeature({
    name: "Ctl/WebinyApi",
    register(container) {
        container.register(WebinyApi).inSingletonScope();
    }
});
