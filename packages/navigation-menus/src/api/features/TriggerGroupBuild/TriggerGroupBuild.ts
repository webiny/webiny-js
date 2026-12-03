import { randomUUID } from "node:crypto";
import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { TriggerGroupBuild as TriggerGroupBuildAbstraction } from "./abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { forEachWithConcurrency } from "~/api/domain/forEachWithConcurrency.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuGroupRequestPatch } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import {
    NAVIGATION_MENUS_BUILD_TASK,
    NAVIGATION_MENUS_REBUILD_ALL_TASK,
    OWNER_STALE_AFTER_MS,
    REBUILD_ALL_GROUP_KEY
} from "~/api/domain/constants.js";

const CONCURRENCY = 10;

interface IBuildTaskInput {
    groupKey: string;
    ownerToken: string;
}

class TriggerGroupBuildImpl implements TriggerGroupBuildAbstraction.Interface {
    public constructor(
        private readonly requests: GroupRequestRepository.Interface,
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly buildTaskStatus: BuildTaskStatus.Interface,
        private readonly taskService: TaskService.Interface
    ) {}

    public async execute(
        input: TriggerGroupBuildAbstraction.Input
    ): Promise<Result<void, NavigationMenuPersistenceError>> {
        const now = new Date().toISOString();
        let failure: NavigationMenuPersistenceError | null = null;

        const patch: NavigationMenuGroupRequestPatch = {};
        if (input.touchedMenuIds && input.touchedMenuIds.length > 0) {
            patch.touchedMenuIds = Object.fromEntries(input.touchedMenuIds.map(id => [id, now]));
        }
        if (input.deletedMenuIds) {
            patch.deletedMenuIds = input.deletedMenuIds;
        }

        // The request is stored first, so a task that starts later always sees it.
        await forEachWithConcurrency(input.groupKeys, CONCURRENCY, async groupKey => {
            const updated = await this.requests.update(groupKey, {
                ...patch,
                requestId: randomUUID()
            });
            if (updated.isFail()) {
                failure ??= NavigationMenuPersistenceError.from(updated.error);
            }
        });

        const ownersResult = await this.owners.getMany(input.groupKeys);
        if (ownersResult.isFail()) {
            return Result.fail(NavigationMenuPersistenceError.from(ownersResult.error));
        }
        const ownersByKey = new Map<string, NavigationMenuGroupOwner>();
        for (const owner of ownersResult.value) {
            ownersByKey.set(owner.groupKey, owner);
        }

        await forEachWithConcurrency(input.groupKeys, CONCURRENCY, async groupKey => {
            const owner = ownersByKey.get(groupKey);
            if (owner && (await this.isAlive(owner))) {
                return;
            }

            const ownerToken = randomUUID();
            const taken = await this.owners.update(groupKey, {
                ownerToken,
                heartbeatAt: new Date().toISOString(),
                buildTaskId: null
            });
            if (taken.isFail()) {
                failure ??= NavigationMenuPersistenceError.from(taken.error);
                return;
            }

            const triggered = await this.taskService.trigger<IBuildTaskInput>({
                definition:
                    groupKey === REBUILD_ALL_GROUP_KEY
                        ? NAVIGATION_MENUS_REBUILD_ALL_TASK
                        : NAVIGATION_MENUS_BUILD_TASK,
                input: { groupKey, ownerToken }
            });
            if (triggered.isFail()) {
                failure ??= NavigationMenuPersistenceError.from(triggered.error);
                const released = await this.owners.update(
                    groupKey,
                    { ownerToken: null },
                    ownerToken
                );
                if (released.isFail()) {
                    failure ??= NavigationMenuPersistenceError.from(released.error);
                }
                return;
            }

            const stored = await this.owners.update(
                groupKey,
                { buildTaskId: triggered.value.id },
                ownerToken
            );
            if (stored.isFail()) {
                failure ??= NavigationMenuPersistenceError.from(stored.error);
            }
        });

        if (failure) {
            return Result.fail(failure);
        }
        return Result.ok();
    }

    private async isAlive(owner: NavigationMenuGroupOwner): Promise<boolean> {
        if (!owner.ownerToken || !owner.heartbeatAt) {
            return false;
        }
        const age = Date.now() - new Date(owner.heartbeatAt).getTime();
        if (!(age < OWNER_STALE_AFTER_MS)) {
            return false;
        }
        if (!owner.buildTaskId) {
            return true;
        }
        return this.buildTaskStatus.isActive(owner.buildTaskId);
    }
}

export const TriggerGroupBuild = TriggerGroupBuildAbstraction.createImplementation({
    implementation: TriggerGroupBuildImpl,
    dependencies: [GroupRequestRepository, GroupOwnerRepository, BuildTaskStatus, TaskService]
});
