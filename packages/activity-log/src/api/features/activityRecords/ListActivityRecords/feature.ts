import { createFeature } from "@webiny/feature/api";
import { ListActivityRecordsRepository } from "./ListActivityRecordsRepository.js";
import { ListActivityRecordsUseCase } from "./ListActivityRecordsUseCase.js";

export const ListActivityRecordsFeature = createFeature({
    name: "ActivityLog/ListActivityRecords",
    register(container) {
        container.register(ListActivityRecordsUseCase);
        container.register(ListActivityRecordsRepository).inSingletonScope();
    }
});
