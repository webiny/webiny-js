import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { SyncTargetFolderUseCase } from "@webiny/api-workflows/features/review/SyncTargetFolder/index.js";
import { ReviewPersistenceError } from "@webiny/api-workflows/domain/review/errors.js";

class FailingSyncTargetFolder implements SyncTargetFolderUseCase.Interface {
    public constructor(private decoratee: SyncTargetFolderUseCase.Interface) {}

    public async execute(): SyncTargetFolderUseCase.Return {
        return Result.fail(new ReviewPersistenceError(new Error("Storage is down.")));
    }
}

class ThrowingSyncTargetFolder implements SyncTargetFolderUseCase.Interface {
    public constructor(private decoratee: SyncTargetFolderUseCase.Interface) {}

    public async execute(): SyncTargetFolderUseCase.Return {
        throw new Error("Storage is down.");
    }
}

/** The review folder sync returns a failed result (`legacyPlugins`). */
export const failSyncTargetFolder = (container: Container) => {
    container.registerDecorator(
        SyncTargetFolderUseCase.createDecorator({
            decorator: FailingSyncTargetFolder,
            dependencies: []
        })
    );
};

/** The review folder sync throws (`legacyPlugins`). */
export const throwSyncTargetFolder = (container: Container) => {
    container.registerDecorator(
        SyncTargetFolderUseCase.createDecorator({
            decorator: ThrowingSyncTargetFolder,
            dependencies: []
        })
    );
};
