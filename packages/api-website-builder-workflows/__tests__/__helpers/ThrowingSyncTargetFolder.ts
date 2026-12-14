import { SyncTargetFolderUseCase } from "@webiny/api-workflows/features/review/SyncTargetFolder/index.js";

export class ThrowingSyncTargetFolder implements SyncTargetFolderUseCase.Interface {
    public constructor(private decoratee: SyncTargetFolderUseCase.Interface) {}

    public async execute(): SyncTargetFolderUseCase.Return {
        throw new Error("Storage is down.");
    }
}
