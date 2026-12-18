import { createFeature } from "@webiny/feature/admin";
import { BrowserLocationGateway } from "./abstractions.js";
import { WindowLocationGateway } from "./WindowLocationGateway.js";

export const BrowserLocationFeature = createFeature({
    name: "OAuth/BrowserLocation",
    register(container) {
        container.register(WindowLocationGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            gateway: container.resolve(BrowserLocationGateway)
        };
    }
});
