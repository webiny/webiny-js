import { createFeature } from "@webiny/feature/api";
import { AppendActivityRecordRepository } from "./AppendActivityRecordRepository.js";
import { AppendActivityRecordUseCase } from "./AppendActivityRecordUseCase.js";

export const AppendActivityRecordFeature = createFeature({
    name: "ActivityLog/AppendActivityRecord",
    register(container) {
        container.register(AppendActivityRecordUseCase);
        container.register(AppendActivityRecordRepository).inSingletonScope();
    }
});
