import { createFeature } from "@webiny/feature/api";
import { DataSyncSchema } from "~/api/graphql/DataSyncSchema.js";
import { CheckDataSyncPossibleUseCase } from "./CheckDataSyncPossibleUseCase.js";
import { GetDataSyncUseCase } from "./GetDataSyncUseCase.js";

/* Tells the people in a moved tenant whether their latest changes have arrived. Needs `TenantMoveFeature`. */
export const DataSyncFeature = createFeature({
    name: "TenantManagerDataSync",
    register(container) {
        container.register(GetDataSyncUseCase);
        container.register(CheckDataSyncPossibleUseCase);
        container.register(DataSyncSchema);
    }
});
