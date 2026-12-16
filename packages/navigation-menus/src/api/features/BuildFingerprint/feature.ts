import { createFeature } from "@webiny/feature/api";
import { BuildFingerprint } from "./BuildFingerprint.js";

export const BuildFingerprintFeature = createFeature({
    name: "NavigationMenus/BuildFingerprint",
    register(container) {
        container.register(BuildFingerprint).inSingletonScope();
    }
});
