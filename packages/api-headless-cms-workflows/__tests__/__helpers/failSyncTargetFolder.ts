import type { Container } from "@webiny/di";
import { SyncTargetFolderUseCase } from "@webiny/api-workflows/features/review/SyncTargetFolder/index.js";
import { FailingSyncTargetFolder } from "./FailingSyncTargetFolder.js";

/** The review folder sync returns a failed result (`legacyPlugins`). */
export const failSyncTargetFolder = (container: Container) => {
    container.registerDecorator(
        SyncTargetFolderUseCase.createDecorator({
            decorator: FailingSyncTargetFolder,
            dependencies: []
        })
    );
};
