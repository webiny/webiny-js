import { ActivityRecordModel } from "~/api/domain/ActivityRecordModel.js";
import { AppendActivityRecordUseCase } from "~/api/features/activityRecords/AppendActivityRecord/index.js";
import { DeleteActivityRecordsUseCase } from "~/api/features/activityRecords/DeleteActivityRecords/index.js";
import { ExtendActivitySummaryValuesUseCase } from "~/api/features/activityRecords/ExtendActivitySummaryValues/index.js";
import { FindStaleActivityRecordsUseCase } from "~/api/features/activityRecords/FindStaleActivityRecords/index.js";
import { ListActivityRecordsRepository } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { SettleActivitySummaryUseCase } from "~/api/features/activityRecords/SettleActivitySummary/index.js";
import { ActivityRecordsFeature } from "~/api/features/activityRecords/feature.js";
import { useTestRequest } from "../../support/useTestRequest.js";
import { describeStoreConformance } from "./storeConformance.js";

/*
 * The private-model repositories against the contract. The suite never mentions the CMS; this
 * file is the only part that knows the store needs one running, so testing a second store means
 * writing a sibling of it.
 */
const request = useTestRequest({
    setup: container => {
        container.register(ActivityRecordModel);
        ActivityRecordsFeature.register(container);
    }
});

describeStoreConformance("private CMS model", {
    run: callback => {
        return request.withContainer(container => {
            return callback({
                append: container.resolve(AppendActivityRecordUseCase),
                list: container.resolve(ListActivityRecordsRepository),
                delete: container.resolve(DeleteActivityRecordsUseCase),
                settleSummary: container.resolve(SettleActivitySummaryUseCase),
                extendSummaryValues: container.resolve(ExtendActivitySummaryValuesUseCase),
                findStale: container.resolve(FindStaleActivityRecordsUseCase)
            });
        });
    }
});
