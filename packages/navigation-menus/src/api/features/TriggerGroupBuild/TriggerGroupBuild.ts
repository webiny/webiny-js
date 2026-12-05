import { randomUUID } from "node:crypto";
import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TriggerGroupBuild as TriggerGroupBuildAbstraction } from "./abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { isOwnerAlive } from "~/api/domain/isOwnerAlive.js";
import { forEachWithConcurrency } from "@webiny/utils";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type {
    NavigationMenuGroupRequest,
    NavigationMenuGroupRequestPatch
} from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import {
    NAVIGATION_MENUS_BUILD_TASK,
    NAVIGATION_MENUS_REBUILD_ALL_TASK,
    REBUILD_ALL_GROUP_KEY,
    REQUEST_PATCH_ATTEMPTS
} from "~/api/domain/constants.js";

const CONCURRENCY = 10;

interface IBuildTaskInput {
    groupKey: string;
    ownerToken: string;
}

/** Whether every stored time of the map is at least the patch time for the same menu id. */
const holdsTimes = (
    stored: Record<string, string> | undefined,
    wanted: Record<string, string> | undefined
): boolean =>
    Object.entries(wanted ?? {}).every(
        ([menuId, at]) => !!stored && Object.hasOwn(stored, menuId) && stored[menuId] >= at
    );

/** Whether every menu of the patch is in the stored request (sync times: stored is not older). */
const holdsPatch = (
    request: NavigationMenuGroupRequest | null,
    patch: NavigationMenuGroupRequestPatch
): boolean => {
    const touched = Object.keys(patch.touchedMenuIds ?? {});
    const deleted = Object.keys(patch.deletedMenuIds ?? {});
    return (
        touched.every(menuId => !!request && Object.hasOwn(request.touchedMenuIds, menuId)) &&
        deleted.every(menuId => !!request && Object.hasOwn(request.deletedMenuIds, menuId)) &&
        holdsTimes(request?.syncRequestedAt, patch.syncRequestedAt) &&
        holdsTimes(request?.syncSuggestedAt, patch.syncSuggestedAt)
    );
};

class TriggerGroupBuildImpl implements TriggerGroupBuildAbstraction.Interface {
    public constructor(
        private readonly requests: GroupRequestRepository.Interface,
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly buildTaskStatus: BuildTaskStatus.Interface,
        private readonly taskService: TaskService.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async execute(
        input: TriggerGroupBuildAbstraction.Input
    ): Promise<Result<void, NavigationMenuPersistenceError>> {
        const groupKeys = Array.from(new Set(input.groupKeys));
        const now = new Date().toISOString();
        let failure: NavigationMenuPersistenceError | null = null;

        const patch: NavigationMenuGroupRequestPatch = {};
        if (input.touchedMenuIds && input.touchedMenuIds.length > 0) {
            patch.touchedMenuIds = Object.fromEntries(input.touchedMenuIds.map(id => [id, now]));
        }
        if (input.deletedMenuIds) {
            patch.deletedMenuIds = input.deletedMenuIds;
        }

        if (input.syncRequestedMenuIds && input.syncRequestedMenuIds.length > 0) {
            patch.syncRequestedAt = Object.fromEntries(
                input.syncRequestedMenuIds.map(id => [id, now])
            );
        }
        if (input.syncSuggestedMenuIds && input.syncSuggestedMenuIds.length > 0) {
            patch.syncSuggestedAt = Object.fromEntries(
                input.syncSuggestedMenuIds.map(id => [id, now])
            );
        }

        const namesMenus =
            !!patch.touchedMenuIds ||
            !!patch.deletedMenuIds ||
            !!patch.syncRequestedAt ||
            !!patch.syncSuggestedAt;

        // The request is stored first, so a task that starts later always sees it. The update is
        // a read-merge-write: a racing trigger can drop this patch's menus, so they are read
        // back and applied again (a lost `requestId` needs no repair: the racer set a new one).
        await forEachWithConcurrency(groupKeys, CONCURRENCY, async groupKey => {
            for (let attempt = 1; attempt <= REQUEST_PATCH_ATTEMPTS; attempt++) {
                const updated = await this.requests.update(groupKey, {
                    ...patch,
                    requestId: randomUUID()
                });
                if (updated.isFail()) {
                    failure ??= NavigationMenuPersistenceError.from(updated.error);
                    return;
                }
                if (!namesMenus) {
                    return;
                }

                const stored = await this.requests.get(groupKey);
                if (stored.isFail()) {
                    failure ??= NavigationMenuPersistenceError.from(stored.error);
                    return;
                }
                if (holdsPatch(stored.value, patch)) {
                    return;
                }
            }

            const error = new NavigationMenuPersistenceError(
                new Error(
                    `The request menus (touched, deleted and sync maps) of group "${groupKey}" could not be stored.`
                )
            );
            this.logger.error(
                { error, groupKey, attempts: REQUEST_PATCH_ATTEMPTS },
                "Racing writes kept dropping the menus of a group build request."
            );
            failure ??= error;
        });

        const ownersResult = await this.owners.getMany(groupKeys);
        if (ownersResult.isFail()) {
            return Result.fail(NavigationMenuPersistenceError.from(ownersResult.error));
        }
        const ownersByKey = new Map<string, NavigationMenuGroupOwner>();
        for (const owner of ownersResult.value) {
            ownersByKey.set(owner.groupKey, owner);
        }

        await forEachWithConcurrency(groupKeys, CONCURRENCY, async groupKey => {
            const owner = ownersByKey.get(groupKey);
            if (await isOwnerAlive(owner, this.buildTaskStatus, new Date())) {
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
}

export const TriggerGroupBuild = TriggerGroupBuildAbstraction.createImplementation({
    implementation: TriggerGroupBuildImpl,
    dependencies: [
        GroupRequestRepository,
        GroupOwnerRepository,
        BuildTaskStatus,
        TaskService,
        Logger
    ]
});
