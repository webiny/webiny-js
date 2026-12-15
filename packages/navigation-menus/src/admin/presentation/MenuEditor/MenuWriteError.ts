import type { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import type { RestoreMenuNodesUseCase } from "~/admin/features/RestoreMenuNodes/abstractions/index.js";
import type { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import type { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";

/** What a save, publish, rollback, unpublish or restore can fail with. */
export type MenuWriteError =
    | UpdateMenuUseCase.Error
    | PublishMenuUseCase.Error
    | UnpublishMenuUseCase.Error
    | RestoreMenuNodesUseCase.Error;
