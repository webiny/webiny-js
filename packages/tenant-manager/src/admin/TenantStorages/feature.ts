import { createFeature } from "@webiny/feature/admin";
import {
    StoragePickerPresenter as PickerAbstraction,
    TenantStorageListPresenter as ListAbstraction
} from "./abstractions.js";
import { TenantStoragesGateway } from "./TenantStoragesGateway.js";
import { TenantStoragesRepository } from "./TenantStoragesRepository.js";
import { StoragePickerPresenter } from "./StoragePickerPresenter.js";
import { TenantStorageListPresenter } from "./TenantStorageListPresenter.js";
import { TenantStorageFormModifier } from "./TenantStorageFormModifier.js";
import { TenantStorageCmsRenderer } from "./TenantStorageCmsRenderer.js";

/**
 * Root's Tenant Manager with `perTenantStorage` on: the storage picker on the create form (read-only
 * once installed) and the Storage column, fed by one cached `listStorages` query.
 */
export const TenantStoragesFeature = createFeature({
    name: "TenantManagerStorages",
    register(container) {
        container.register(TenantStoragesGateway).inSingletonScope();
        container.register(TenantStoragesRepository).inSingletonScope();
        container.register(StoragePickerPresenter);
        container.register(TenantStorageListPresenter).inSingletonScope();
        container.register(TenantStorageFormModifier);
        container.register(TenantStorageCmsRenderer);
    },
    resolve(container) {
        return {
            pickerPresenter: container.resolve(PickerAbstraction),
            listPresenter: container.resolve(ListAbstraction)
        };
    }
});
