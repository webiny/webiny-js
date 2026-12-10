import type { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions.js";
import type { RestoreMenuNodesUseCase } from "~/admin/features/RestoreMenuNodes/abstractions.js";
import type { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions.js";
import type { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions.js";

/** What a save, publish, rollback, unpublish or restore can fail with. */
export type MenuWriteError =
    | UpdateMenuUseCase.Error
    | PublishMenuUseCase.Error
    | UnpublishMenuUseCase.Error
    | RestoreMenuNodesUseCase.Error;
