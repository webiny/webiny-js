import { createFeature } from "@webiny/feature/api";
import { ListActivityRecordsRepository } from "./ListActivityRecordsRepository.js";
import { ListActivityRecordsUseCase } from "./ListActivityRecordsUseCase.js";
import { PassThroughChangesetFilter } from "./PassThroughChangesetFilter.js";
import { ShowAllSummaries } from "./ShowAllSummaries.js";

export const ListActivityRecordsFeature = createFeature({
    name: "ActivityLog/ListActivityRecords",
    register(container) {
        container.register(ListActivityRecordsUseCase);
        container.register(ListActivityRecordsRepository).inSingletonScope();
        container.register(PassThroughChangesetFilter).inSingletonScope();
        container.register(ShowAllSummaries).inSingletonScope();
    }
});
