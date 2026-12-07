import { createFeature } from "@webiny/feature/api";
import { OAuthServerClient } from "./OAuthServerClient.js";

export const OAuthServerFeature = createFeature({
    name: "Ctl/OAuthServer",
    register(container) {
        container.register(OAuthServerClient).inSingletonScope();
    }
});
