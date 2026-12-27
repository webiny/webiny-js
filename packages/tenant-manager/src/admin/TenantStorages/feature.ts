import { createFeature } from "@webiny/feature/admin";
import { TenantStorageListPresenter as ListAbstraction } from "./abstractions.js";
import { TenantStoragesGateway } from "./TenantStoragesGateway.js";
import { TenantStoragesRepository } from "./TenantStoragesRepository.js";
import { TenantStorageListPresenter } from "./TenantStorageListPresenter.js";
import { TenantStorageFormModifier } from "./TenantStorageFormModifier.js";

/**
 * The Storage column and root's storage (in the sidebar's tenant menu), shown when the deploy has
 * more than one storage, which one cached `listStorages` query says. The form's Storage field is a
 * plain select whose options come with the Tenant model: required until the tenant is installed,
 * read-only after that.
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
