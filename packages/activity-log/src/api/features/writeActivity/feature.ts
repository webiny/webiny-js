import { createFeature } from "@webiny/feature/api";
import { ActivitySourceResolver } from "./ActivitySourceResolver.js";
import { ActivityWriter } from "./ActivityWriter.js";

/** Writes one record for any recorder: actor, source, correlation and failure containment. */
export const WriteActivityFeature = createFeature({
    name: "ActivityLog/WriteActivity",
    register(container) {
        container.register(ActivitySourceResolver).inSingletonScope();
        container.register(ActivityWriter).inSingletonScope();
    }
});
