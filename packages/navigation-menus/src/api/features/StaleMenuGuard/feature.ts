import { createFeature } from "@webiny/feature/api";
import { StaleMenuGuard } from "./StaleMenuGuard.js";

export const StaleMenuGuardFeature = createFeature({
    name: "NavigationMenus/StaleMenuGuard",
    register(container) {
        container.register(StaleMenuGuard).inSingletonScope();
    }
});
