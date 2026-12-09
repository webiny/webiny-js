import type { Container } from "@webiny/di";
import { SyncTargetFolderUseCase } from "@webiny/api-workflows/features/review/SyncTargetFolder/index.js";
import { ThrowingSyncTargetFolder } from "./ThrowingSyncTargetFolder.js";

/** The review folder sync throws (`legacyPlugins`). */
export const throwSyncTargetFolder = (container: Container) => {
    container.registerDecorator(
        SyncTargetFolderUseCase.createDecorator({
            decorator: ThrowingSyncTargetFolder,
            dependencies: []
        })
    );
};
