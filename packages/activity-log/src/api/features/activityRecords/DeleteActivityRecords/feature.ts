import { createFeature } from "@webiny/feature/api";
import { DeleteActivityRecordsRepository } from "./DeleteActivityRecordsRepository.js";
import { DeleteActivityRecordsUseCase } from "./DeleteActivityRecordsUseCase.js";

export const DeleteActivityRecordsFeature = createFeature({
    name: "ActivityLog/DeleteActivityRecords",
    register(container) {
        container.register(DeleteActivityRecordsUseCase);
        container.register(DeleteActivityRecordsRepository).inSingletonScope();
    }
});
