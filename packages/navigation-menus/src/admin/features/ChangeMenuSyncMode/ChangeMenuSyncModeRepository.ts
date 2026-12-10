import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import {
    ChangeMenuSyncModeGateway,
    ChangeMenuSyncModeRepository as RepositoryAbstraction
} from "./abstractions.js";

class ChangeMenuSyncModeRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ChangeMenuSyncModeGateway.Interface) {}

    async execute(menuId: string, syncMode: SyncMode): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(menuId, syncMode));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ChangeMenuSyncModeRepository = RepositoryAbstraction.createImplementation({
    implementation: ChangeMenuSyncModeRepositoryImpl,
    dependencies: [ChangeMenuSyncModeGateway]
});
