import { createFeature } from "@webiny/feature/admin";
import { TenantStorageListPresenter as ListAbstraction } from "./abstractions.js";
import { TenantStoragesGateway } from "./TenantStoragesGateway.js";
import { TenantStoragesRepository } from "./TenantStoragesRepository.js";
import { TenantStorageListPresenter } from "./TenantStorageListPresenter.js";
import { TenantStorageFormModifier } from "./TenantStorageFormModifier.js";

/**
 * `perTenantStorage` on: the Storage column and root's storage (in the header's tenant tooltip),
 * fed by one cached `listStorages` query. The form's Storage field is a plain select whose options
 * and default come with the Tenant model; it's read-only once the tenant is installed.
 */
export const TenantStoragesFeature = createFeature({
    name: "TenantManagerStorages",
    register(container) {
        container.register(TenantStoragesGateway).inSingletonScope();
        container.register(TenantStoragesRepository).inSingletonScope();
        container.register(TenantStorageListPresenter).inSingletonScope();
        container.register(TenantStorageFormModifier);
    },
    resolve(container) {
        return {
            listPresenter: container.resolve(ListAbstraction)
        };
    }
});
