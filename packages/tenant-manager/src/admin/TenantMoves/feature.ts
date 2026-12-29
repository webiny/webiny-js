import { createFeature } from "@webiny/feature/admin";
import { ChangeStoragePresenter as ChangeAbstraction } from "./abstractions.js";
import { TenantMoveListPresenter as ListAbstraction } from "./abstractions.js";
import { ChangeStoragePresenter } from "./ChangeStoragePresenter.js";
import { TenantMoveListPresenter } from "./TenantMoveListPresenter.js";
import { TenantMovesGateway } from "./TenantMovesGateway.js";
import { TenantMovesRepository } from "./TenantMovesRepository.js";

/* Moving an installed tenant to another storage. Needs `TenantStoragesFeature`, which knows the storages. */
export const TenantMovesFeature = createFeature({
    name: "TenantManager/TenantMoves",
    register(container) {
        container.register(TenantMovesGateway).inSingletonScope();
        container.register(TenantMovesRepository).inSingletonScope();
        container.register(TenantMoveListPresenter).inSingletonScope();
        container.register(ChangeStoragePresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            listPresenter: container.resolve(ListAbstraction),
            changePresenter: container.resolve(ChangeAbstraction)
        };
    }
});
