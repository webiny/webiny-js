import { createFeature } from "@webiny/feature/admin";
import { ListTrashBinItemsUseCase } from "./ListTrashBinItemsUseCase.js";
import { DeleteTrashBinItemUseCase } from "./DeleteTrashBinItemUseCase.js";
import { RestoreTrashBinItemUseCase } from "./RestoreTrashBinItemUseCase.js";
import { TrashBinBulkActionUseCase } from "./TrashBinBulkActionUseCase.js";

/*
 * Registers the trash bin use cases. The app whose trash it is registers the gateways.
 */
export const TrashBinUseCasesFeature = createFeature({
    name: "TrashBin/UseCases",
    register(container) {
        container.register(ListTrashBinItemsUseCase).inSingletonScope();
        container.register(DeleteTrashBinItemUseCase).inSingletonScope();
        container.register(RestoreTrashBinItemUseCase).inSingletonScope();
        container.register(TrashBinBulkActionUseCase).inSingletonScope();
    }
});
