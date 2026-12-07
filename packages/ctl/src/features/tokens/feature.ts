import { createFeature } from "@webiny/feature/api";
import { AccessTokenProvider } from "./AccessTokenProvider.js";

export const TokensFeature = createFeature({
    name: "Ctl/Tokens",
    register(container) {
        container.register(AccessTokenProvider).inSingletonScope();
    }
});
