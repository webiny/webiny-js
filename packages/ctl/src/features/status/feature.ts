import { createFeature } from "@webiny/feature/api";
import { StatusUseCase } from "./StatusUseCase.js";

export const StatusFeature = createFeature({
    name: "Ctl/Status",
    register(container) {
        container.register(StatusUseCase);
    }
});
