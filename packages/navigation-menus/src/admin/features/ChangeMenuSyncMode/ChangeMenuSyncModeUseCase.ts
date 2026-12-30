import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { ChangeMenuSyncModeRepository } from "./abstractions/index.js";
import { ChangeMenuSyncModeUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ChangeMenuSyncModeUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ChangeMenuSyncModeRepository.Interface) {}

    async execute(menuId: string, syncMode: SyncMode): UseCaseAbstraction.Return {
        return this.repository.execute(menuId, syncMode);
    }
}

export const ChangeMenuSyncModeUseCase = UseCaseAbstraction.createImplementation({
    implementation: ChangeMenuSyncModeUseCaseImpl,
    dependencies: [ChangeMenuSyncModeRepository]
});
