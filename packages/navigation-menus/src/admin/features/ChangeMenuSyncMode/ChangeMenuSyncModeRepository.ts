import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { ChangeMenuSyncModeGateway } from "./abstractions/index.js";
import { ChangeMenuSyncModeRepository as RepositoryAbstraction } from "./abstractions/index.js";

class ChangeMenuSyncModeRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ChangeMenuSyncModeGateway.Interface) {}

    async execute(menuId: string, syncMode: SyncMode): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(menuId, syncMode);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ChangeMenuSyncModeRepository = RepositoryAbstraction.createImplementation({
    implementation: ChangeMenuSyncModeRepositoryImpl,
    dependencies: [ChangeMenuSyncModeGateway]
});
