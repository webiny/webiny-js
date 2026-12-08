import { createFeature } from "@webiny/feature/admin";
import { ListTrashBinItemsUseCase } from "./ListTrashBinItemsUseCase.js";
import { DeleteTrashBinItemUseCase } from "./DeleteTrashBinItemUseCase.js";
import { RestoreTrashBinItemUseCase } from "./RestoreTrashBinItemUseCase.js";
import { TrashBinBulkActionUseCase } from "./TrashBinBulkActionUseCase.js";
import { ListTrashBinItemsUseCase as ListTrashBinItemsAbstraction } from "./abstractions.js";
import { DeleteTrashBinItemUseCase as DeleteTrashBinItemAbstraction } from "./abstractions.js";
import { RestoreTrashBinItemUseCase as RestoreTrashBinItemAbstraction } from "./abstractions.js";
import { TrashBinBulkActionUseCase as TrashBinBulkActionAbstraction } from "./abstractions.js";

/*
 * Registers the trash bin use cases. The app whose trash it is registers the gateways.
 */
export const TrashBinUseCasesFeature = createFeature({
    name: "TrashBin/UseCases",
    register(container) {
        container.register(ListTrashBinItemsUseCase);
        container.register(DeleteTrashBinItemUseCase);
        container.register(RestoreTrashBinItemUseCase);
        container.register(TrashBinBulkActionUseCase);
    },
    resolve(container) {
        return {
            list: container.resolve(ListTrashBinItemsAbstraction),
            delete: container.resolve(DeleteTrashBinItemAbstraction),
            restore: container.resolve(RestoreTrashBinItemAbstraction),
            bulkAction: container.resolve(TrashBinBulkActionAbstraction)
        };
    }
});
