import { createFeature } from "@webiny/feature/api";
import { DataPipelineFeature } from "@webiny/data-pipeline";
import { PipelineLogger } from "@webiny/data-pipeline";
import { NullDroppedRecordLog } from "./NullDroppedRecordLog.js";
import { NullTransferredRecordLog } from "./NullTransferredRecordLog.js";
import { TenantCatchUp } from "./TenantCatchUp.js";
import { TenantCopier } from "./TenantCopier.js";
import { TenantCopyGuard } from "./TenantCopyGuard.js";
import { Logger } from "~/features/logger/index.js";

/* The storages register the readers and writers. */
export const TenantCopyFeature = createFeature({
    name: "TenantCopy",
    register(container) {
        container.registerFactory(PipelineLogger, () => container.resolve(Logger));
        container.register(NullDroppedRecordLog);
        container.register(NullTransferredRecordLog);
        DataPipelineFeature.register(container);
        container.register(TenantCopyGuard);
        container.register(TenantCopier);
        container.register(TenantCatchUp);
    }
});
