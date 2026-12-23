import { Result } from "@webiny/feature/api";
import { ListStoredMenuRevisionsRepository } from "~/api/features/ListStoredMenuRevisions/abstractions.js";
import { ListMenuRevisionsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import type { NavigationMenuRevisionItem } from "./abstractions/index.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";

class ListMenuRevisionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly revisions: ListStoredMenuRevisionsRepository.Interface,
        private readonly syncStates: SyncStateRepository.Interface
    ) {}

    async execute(
        menuId: string
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const result = await this.revisions.execute(menuId);
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        if (result.value.length === 0) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }

        const statesResult = await this.syncStates.getMany([menuId]);
        if (statesResult.isFail()) {
            return Result.fail(statesResult.error);
        }

        const state = statesResult.value.find(item => item.menuId === menuId);
        const systemWrites = state?.systemWrites ?? {};
        /*
         * States written before `systemWrites` existed know only the last system write, which
         * can match the latest revision only: a rollback publish copies its `savedOn` onto an
         * older one.
         */
        const fallback = Object.keys(systemWrites).length === 0;
        const versions = result.value.map(revision => revision.version);
        const latestVersion = Math.max(...versions);

        const items = result.value.map((revision): NavigationMenuRevisionItem => {
            let bySync =
                Object.hasOwn(systemWrites, revision.id) &&
                systemWrites[revision.id] === revision.savedOn;
            if (fallback && revision.version === latestVersion) {
                bySync = !!state?.systemSavedOn && state.systemSavedOn === revision.savedOn;
            }
            // Field by field: a stored menu's nodes and settings must not reach GraphQL.
            return {
                id: revision.id,
                version: revision.version,
                status: revision.status,
                savedOn: revision.savedOn,
                savedBy: revision.savedBy,
                bySync
            };
        });

        return Result.ok(items);
    }
}

export const ListMenuRevisionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMenuRevisionsUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        ListStoredMenuRevisionsRepository,
        SyncStateRepository
    ]
});
