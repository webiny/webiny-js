import { createFeature } from "@webiny/feature/api";
import { StepRunScope } from "./StepRunScope.js";

export const StepRunScopeFeature = createFeature({
    name: "Workflows/StepRunScope",
    register(container) {
        container.register(StepRunScope).inSingletonScope();
    }
});
