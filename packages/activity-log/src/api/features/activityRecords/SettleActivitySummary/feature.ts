import { createFeature } from "@webiny/feature/api";
import { SettleActivitySummaryRepository } from "./SettleActivitySummaryRepository.js";
import { SettleActivitySummaryUseCase } from "./SettleActivitySummaryUseCase.js";

export const SettleActivitySummaryFeature = createFeature({
    name: "ActivityLog/SettleActivitySummary",
    register(container) {
        container.register(SettleActivitySummaryUseCase);
        container.register(SettleActivitySummaryRepository).inSingletonScope();
    }
});
