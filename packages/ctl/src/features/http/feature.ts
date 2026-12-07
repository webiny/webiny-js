import { createFeature } from "@webiny/feature/api";
import { HttpClient } from "./HttpClient.js";

export const HttpFeature = createFeature({
    name: "Ctl/Http",
    register(container) {
        container.register(HttpClient).inSingletonScope();
    }
});
