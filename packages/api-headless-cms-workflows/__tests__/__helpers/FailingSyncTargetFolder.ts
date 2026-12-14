import { Result } from "@webiny/feature/api";
import { SyncTargetFolderUseCase } from "@webiny/api-workflows/features/review/SyncTargetFolder/index.js";
import { ReviewPersistenceError } from "@webiny/api-workflows/domain/review/errors.js";

export class FailingSyncTargetFolder implements SyncTargetFolderUseCase.Interface {
    public constructor(private decoratee: SyncTargetFolderUseCase.Interface) {}

    public async execute(): SyncTargetFolderUseCase.Return {
        return Result.fail(new ReviewPersistenceError(new Error("Storage is down.")));
    }
}
