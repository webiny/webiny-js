import type { Container } from "@webiny/di";
import { SyncTargetFolderUseCase } from "@webiny/workflows/api/features/review/SyncTargetFolder/index.js";
import { ThrowingSyncTargetFolder } from "./ThrowingSyncTargetFolder.js";

export const throwSyncTargetFolder = (container: Container) => {
    container.registerDecorator(
        SyncTargetFolderUseCase.createDecorator({
            decorator: ThrowingSyncTargetFolder,
            dependencies: []
        })
    );
};
