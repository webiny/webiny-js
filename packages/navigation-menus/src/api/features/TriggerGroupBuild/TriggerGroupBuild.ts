import { randomUUID } from "node:crypto";
import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TriggerGroupBuild as TriggerGroupBuildAbstraction } from "./abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { GroupOwnerLiveness } from "~/api/domain/GroupOwnerLiveness.js";
import { forEachWithConcurrency } from "@webiny/utils";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuGroupRequest } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestPatch } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import { NAVIGATION_MENUS_BUILD_TASK } from "~/api/domain/constants.js";
import { NAVIGATION_MENUS_REBUILD_ALL_TASK } from "~/api/domain/constants.js";
import { REBUILD_ALL_GROUP_KEY } from "~/api/domain/constants.js";
import { REQUEST_PATCH_ATTEMPTS } from "~/api/domain/constants.js";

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
            const touchedEntries = input.touchedMenuIds.map((id): [string, string] => [id, now]);
            patch.touchedMenuIds = Object.fromEntries(touchedEntries);
        }
        if (input.deletedMenuIds) {
            patch.deletedMenuIds = input.deletedMenuIds;
        }

        if (input.syncRequestedMenuIds && input.syncRequestedMenuIds.length > 0) {
            const requestedEntries = input.syncRequestedMenuIds.map((id): [string, string] => [
                id,
                now
            ]);
            patch.syncRequestedAt = Object.fromEntries(requestedEntries);
        }
        if (input.syncSuggestedMenuIds && input.syncSuggestedMenuIds.length > 0) {
            const suggestedEntries = input.syncSuggestedMenuIds.map((id): [string, string] => [
                id,
                now
            ]);
            patch.syncSuggestedAt = Object.fromEntries(suggestedEntries);
        }

        const namesMenus =
            !!patch.touchedMenuIds ||
            !!patch.deletedMenuIds ||
            !!patch.syncRequestedAt ||
            !!patch.syncSuggestedAt;

        /*
         * The request is stored first, so a task that starts later always sees it. The update is
         * a read-merge-write: a racing trigger can drop this patch's menus, so they are read
         * back and applied again (a lost `requestId` needs no repair: the racer set a new one).
         */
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
                if (TriggerGroupBuildImpl.holdsPatch(stored.value, patch)) {
                    return;
                }
            }

            const cause = new Error(
                `The request menus (touched, deleted and sync maps) of group "${groupKey}" could not be stored.`
            );
            const error = new NavigationMenuPersistenceError(cause);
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
            if (await GroupOwnerLiveness.isAlive(owner, this.buildTaskStatus, new Date())) {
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

            let definition = NAVIGATION_MENUS_BUILD_TASK;
            if (groupKey === REBUILD_ALL_GROUP_KEY) {
                definition = NAVIGATION_MENUS_REBUILD_ALL_TASK;
            }
            const triggered = await this.taskService.trigger<IBuildTaskInput>({
                definition,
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

    /** Whether every menu of the patch is in the stored request (sync times: stored is not older). */
    private static holdsPatch(
        request: NavigationMenuGroupRequest | null,
        patch: NavigationMenuGroupRequestPatch
    ): boolean {
        const touched = Object.keys(patch.touchedMenuIds ?? {});
        const deleted = Object.keys(patch.deletedMenuIds ?? {});
        return (
            touched.every(menuId => !!request && Object.hasOwn(request.touchedMenuIds, menuId)) &&
            deleted.every(menuId => !!request && Object.hasOwn(request.deletedMenuIds, menuId)) &&
            TriggerGroupBuildImpl.holdsTimes(request?.syncRequestedAt, patch.syncRequestedAt) &&
            TriggerGroupBuildImpl.holdsTimes(request?.syncSuggestedAt, patch.syncSuggestedAt)
        );
    }

    /** Whether every stored time of the map is at least the patch time for the same menu id. */
    private static holdsTimes(
        stored: Record<string, string> | undefined,
        wanted: Record<string, string> | undefined
    ): boolean {
        return Object.entries(wanted ?? {}).every(
            ([menuId, at]) => !!stored && Object.hasOwn(stored, menuId) && stored[menuId] >= at
        );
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
