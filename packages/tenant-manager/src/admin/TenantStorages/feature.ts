import { createFeature } from "@webiny/feature/admin";
import { TenantStorageListPresenter as ListAbstraction } from "./abstractions.js";
import { TenantStoragesGateway } from "./TenantStoragesGateway.js";
import { TenantStoragesRepository } from "./TenantStoragesRepository.js";
import { TenantStorageListPresenter } from "./TenantStorageListPresenter.js";

/**
 * Root's Tenant Manager with `perTenantStorage` on: the Storage column and root's storage, fed by
 * one cached `listStorages` query. The form's Storage field is a plain select: its options come with
 * the Tenant model.
 */
export const TenantStoragesFeature = createFeature({
    name: "TenantManagerStorages",
    register(container) {
        container.register(TenantStoragesGateway).inSingletonScope();
        container.register(TenantStoragesRepository).inSingletonScope();
        container.register(TenantStorageListPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            listPresenter: container.resolve(ListAbstraction)
        };
    }
});
