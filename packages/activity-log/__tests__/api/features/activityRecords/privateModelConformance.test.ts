import { ActivityRecordModel } from "~/api/domain/ActivityRecordModel.js";
import { ActivityRecordsRepository } from "~/api/features/activityRecords/abstractions.js";
import { ActivityRecordsFeature } from "~/api/features/activityRecords/feature.js";
import { useTestRequest } from "../../support/useTestRequest.js";
import { describeRepositoryConformance } from "./repositoryConformance.js";

/*
 * The private-model repository against the contract. The suite never mentions the CMS; this file
 * is the only part that knows the repository needs one running, so testing a second store means
 * writing a sibling of it.
 */
const request = useTestRequest({
    setup: container => {
        container.register(ActivityRecordModel);
        ActivityRecordsFeature.register(container);
    }
});

describeRepositoryConformance("private CMS model", {
    run: callback => {
        return request.withContainer(container => {
            const repository = container.resolve(ActivityRecordsRepository);
            return callback(repository);
        });
    }
});
