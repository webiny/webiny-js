import { createFeature } from "@webiny/feature/admin";
import { ChangeStoragePresenter as ChangeAbstraction } from "./abstractions.js";
import { StorageCopyListPresenter as ListAbstraction } from "./abstractions.js";
import { SwitchStoragePresenter as SwitchAbstraction } from "./abstractions.js";
import { ChangeStoragePresenter } from "./ChangeStoragePresenter.js";
import { StorageCopiesGateway } from "./StorageCopiesGateway.js";
import { StorageCopiesRepository } from "./StorageCopiesRepository.js";
import { StorageCopyListPresenter } from "./StorageCopyListPresenter.js";
import { SwitchStoragePresenter } from "./SwitchStoragePresenter.js";

/* Moving an installed tenant to another storage. Needs `TenantStoragesFeature`, which knows the storages. */
export const StorageCopiesFeature = createFeature({
    name: "TenantManager/StorageCopies",
    register(container) {
        container.register(StorageCopiesGateway).inSingletonScope();
        container.register(StorageCopiesRepository).inSingletonScope();
        container.register(StorageCopyListPresenter).inSingletonScope();
        container.register(ChangeStoragePresenter).inSingletonScope();
        container.register(SwitchStoragePresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            listPresenter: container.resolve(ListAbstraction),
            changePresenter: container.resolve(ChangeAbstraction),
            switchPresenter: container.resolve(SwitchAbstraction)
        };
    }
});
