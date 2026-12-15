import type { Container } from "@webiny/di";
import { SyncTargetFolderUseCase } from "@webiny/workflows/api/features/review/SyncTargetFolder/index.js";
import { FailingSyncTargetFolder } from "./FailingSyncTargetFolder.js";

export const failSyncTargetFolder = (container: Container) => {
    container.registerDecorator(
        SyncTargetFolderUseCase.createDecorator({
            decorator: FailingSyncTargetFolder,
            dependencies: []
        })
    );
};
