import { createFeature } from "@webiny/feature/admin";
import { DataSyncPresenter as PresenterAbstraction } from "./abstractions.js";
import { DataSyncGateway } from "./DataSyncGateway.js";
import { DataSyncPresenter } from "./DataSyncPresenter.js";
import { DataSyncRepository } from "./DataSyncRepository.js";

/*
 * Needs `LiveUpdatesFeature`, and `CurrentTenantFeature`, which knows whether the tenant can be moved, and
 * its sync at page load.
 */
export const DataSyncFeature = createFeature({
    name: "TenantManager/DataSync",
    register(container) {
        container.register(DataSyncGateway).inSingletonScope();
        container.register(DataSyncRepository).inSingletonScope();
        container.register(DataSyncPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(PresenterAbstraction)
        };
    }
});
