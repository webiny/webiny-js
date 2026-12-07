import { createFeature } from "@webiny/feature/api";
import { CtlHome } from "./CtlHome.js";

export const HomeFeature = createFeature({
    name: "Ctl/Home",
    register(container) {
        container.register(CtlHome).inSingletonScope();
    }
});
