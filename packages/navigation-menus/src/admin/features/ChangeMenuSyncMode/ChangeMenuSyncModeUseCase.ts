import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { ChangeMenuSyncModeRepository } from "./abstractions.js";
import { ChangeMenuSyncModeUseCase as UseCaseAbstraction } from "./abstractions.js";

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
