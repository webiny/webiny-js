import { createFeature } from "@webiny/feature/api";
import { WhoamiUseCase } from "./WhoamiUseCase.js";

export const WhoamiFeature = createFeature({
    name: "Ctl/Whoami",
    register(container) {
        container.register(WhoamiUseCase);
    }
});
