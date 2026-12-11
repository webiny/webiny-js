import { createFeature } from "@webiny/feature/api";
import { ExtendActivitySummaryValuesRepository } from "./ExtendActivitySummaryValuesRepository.js";
import { ExtendActivitySummaryValuesUseCase } from "./ExtendActivitySummaryValuesUseCase.js";

export const ExtendActivitySummaryValuesFeature = createFeature({
    name: "ActivityLog/ExtendActivitySummaryValues",
    register(container) {
        container.register(ExtendActivitySummaryValuesUseCase);
        container.register(ExtendActivitySummaryValuesRepository).inSingletonScope();
    }
});
