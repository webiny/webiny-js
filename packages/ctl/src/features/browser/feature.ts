import { createFeature } from "@webiny/feature/api";
import { BrowserOpener } from "./BrowserOpener.js";

export const BrowserFeature = createFeature({
    name: "Ctl/Browser",
    register(container) {
        container.register(BrowserOpener).inSingletonScope();
    }
});
