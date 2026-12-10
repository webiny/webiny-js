import { createFeature } from "@webiny/feature/api";
import { FindStaleActivityRecordsRepository } from "./FindStaleActivityRecordsRepository.js";
import { FindStaleActivityRecordsUseCase } from "./FindStaleActivityRecordsUseCase.js";

export const FindStaleActivityRecordsFeature = createFeature({
    name: "ActivityLog/FindStaleActivityRecords",
    register(container) {
        container.register(FindStaleActivityRecordsUseCase);
        container.register(FindStaleActivityRecordsRepository).inSingletonScope();
    }
});
