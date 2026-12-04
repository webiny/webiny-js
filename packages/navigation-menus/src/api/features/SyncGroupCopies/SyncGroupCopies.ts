import { randomUUID } from "node:crypto";
import { Result } from "@webiny/feature/api";
import { SyncGroupCopies as SyncGroupCopiesAbstraction } from "./abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { WriteMenuBySystemUseCase } from "~/api/features/WriteMenuBySystem/abstractions.js";
import { SystemPublishMenuUseCase } from "~/api/features/SystemPublishMenu/abstractions.js";
import { isPublishingMode } from "~/api/domain/isPublishingMode.js";
import { isPublishPending } from "~/api/domain/isPublishPending.js";
import { countTranslationFlags } from "~/api/domain/translationFlags.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type {
    NavigationMenuSyncState,
    NavigationMenuSyncStatePatch
} from "~/api/domain/NavigationMenuSyncState.js";

type IStatus = SyncGroupCopiesAbstraction.Output["status"];

/** What the step has done so far in this call. */
interface IProgress {
    publishedById: Map<string, NavigationMenu>;
    publishedMenuIds: string[];
    statesById: Map<string, NavigationMenuSyncState>;
    /** A system write or publish happened: from here on the step never fails. */
    wrote: boolean;
}

const now = (): string => new Date().toISOString();

const output = (status: IStatus, progress: IProgress): SyncGroupCopiesAbstraction.Output => ({
    status,
    published: Array.from(progress.publishedById.values()),
    publishedMenuIds: progress.publishedMenuIds,
    states: Array.from(progress.statesById.values())
});

/** A pending publish the copy's mode allows (spec 5.9); `latest` is the written revision, else the latest. */
const shouldPublish = (
    mode: NavigationMenuSyncMode | undefined,
    latest: NavigationMenu,
    published: NavigationMenu | null,
    state: NavigationMenuSyncState | null
): boolean => {
    if (!isPublishingMode(mode) || !isPublishPending(latest, published, state)) {
        return false;
    }
    if (mode === "publish") {
        return true;
    }
    const flags = countTranslationFlags(latest.tree);
    return flags.needsTranslation + flags.missingTranslation === 0;
};

class SyncGroupCopiesImpl implements SyncGroupCopiesAbstraction.Interface {
    constructor(
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly latestMenus: ListLatestMenusRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly syncStates: SyncStateRepository.Interface,
        private readonly writeMenu: WriteMenuBySystemUseCase.Interface,
        private readonly systemPublish: SystemPublishMenuUseCase.Interface
    ) {}

    async execute(
        input: SyncGroupCopiesAbstraction.Input
    ): Promise<Result<SyncGroupCopiesAbstraction.Output, NavigationMenuPersistenceError>> {
        const { groupKey, ownerToken } = input;
        const progress: IProgress = {
            publishedById: new Map(input.published.map(menu => [menu.menuId, menu])),
            publishedMenuIds: [],
            statesById: new Map(input.states.map(state => [state.menuId, state])),
            wrote: false
        };

        const copies = input.records
            .filter(record => !!record.source && record.groupId === groupKey)
            .sort((a, b) => a.menuId.localeCompare(b.menuId));
        if (copies.length === 0) {
            return Result.ok(output("finished", progress));
        }

        const latestResult = await this.latestMenus.execute(copies.map(copy => copy.menuId));
        if (latestResult.isFail()) {
            return Result.fail(latestResult.error);
        }
        const latestById = new Map(latestResult.value.map(menu => [menu.menuId, menu]));
        let owner = input.owner;

        for (const record of copies) {
            const menuId = record.menuId;
            const latest = latestById.get(menuId);
            if (!latest) {
                continue;
            }
            /** Set: the copy's turn failed; null: it succeeded. */
            let failure: string | null = null;
            /** A write or publish of this copy that the owner record must follow. */
            let changed = false;
            let written: NavigationMenu | null = null;

            // A copy the task sees for the first time gets its sync state.
            let state = progress.statesById.get(menuId) ?? null;
            if (!state) {
                const createdResult = await this.syncStates.update(menuId, {
                    lastSyncedSourceHash: record.clonedSourceHash
                });
                progress.wrote = true;
                if (createdResult.isFail()) {
                    failure = createdResult.error.message;
                } else {
                    state = createdResult.value;
                    progress.statesById.set(menuId, state);
                }
            }

            // System write, in the write order of spec 5.9. Adopt writes the stamp only; sync
            // (Task 18) and re-map (Task 19) add `content` to the same write.
            const adoptRequestedAt = record.adoptRequestedAt;
            const adoptPending =
                isPublishingMode(record.syncMode) &&
                !!adoptRequestedAt &&
                adoptRequestedAt > (state?.adoptHandledAt ?? "");
            if (state && failure === null && adoptPending) {
                const stamp = randomUUID();
                const write: WriteMenuBySystemUseCase.Input = { menuId, systemStamp: stamp };
                const done: NavigationMenuSyncStatePatch = {
                    pendingStamp: stamp,
                    nextStamp: null,
                    adoptHandledAt: adoptRequestedAt
                };

                // (1) The next stamp.
                const ownerBeforeStamp = await this.owners.get(groupKey);
                if (ownerBeforeStamp.isFail()) {
                    return progress.wrote
                        ? Result.ok(output("continue", progress))
                        : Result.fail(ownerBeforeStamp.error);
                }
                if (ownerBeforeStamp.value?.ownerToken !== ownerToken) {
                    return Result.ok(output("released", progress));
                }
                owner = ownerBeforeStamp.value;
                changed = true;
                progress.wrote = true;
                const nextResult = await this.syncStates.update(menuId, { nextStamp: stamp });
                if (nextResult.isFail()) {
                    failure = nextResult.error.message;
                }

                // (2) The revision with that stamp.
                if (failure === null) {
                    const ownerBeforeWrite = await this.owners.get(groupKey);
                    if (ownerBeforeWrite.isFail()) {
                        return Result.ok(output("continue", progress));
                    }
                    if (ownerBeforeWrite.value?.ownerToken !== ownerToken) {
                        return Result.ok(output("released", progress));
                    }
                    owner = ownerBeforeWrite.value;
                    const writeResult = await this.writeMenu.execute(write);
                    if (writeResult.isFail()) {
                        failure = writeResult.error.message;
                    } else {
                        written = writeResult.value;
                    }
                }

                // (3) The stamp is pending, the adopt handled.
                if (failure === null) {
                    const doneResult = await this.syncStates.update(menuId, done);
                    if (doneResult.isFail()) {
                        failure = doneResult.error.message;
                    } else {
                        state = doneResult.value;
                        progress.statesById.set(menuId, state);
                    }
                }
            }

            // Publish per the copy's mode, checked again on the directly read record.
            const target = written ?? latest;
            const published = progress.publishedById.get(menuId) ?? null;
            if (failure === null && shouldPublish(record.syncMode, target, published, state)) {
                const ownerBeforePublish = await this.owners.get(groupKey);
                if (ownerBeforePublish.isFail()) {
                    return progress.wrote
                        ? Result.ok(output("continue", progress))
                        : Result.fail(ownerBeforePublish.error);
                }
                if (ownerBeforePublish.value?.ownerToken !== ownerToken) {
                    return Result.ok(output("released", progress));
                }
                owner = ownerBeforePublish.value;

                const freshResult = await this.settingsRecords.get(menuId);
                if (freshResult.isFail()) {
                    failure = freshResult.error.message;
                } else {
                    const fresh = freshResult.value;
                    const stillCopy = !!fresh && !!fresh.source && fresh.groupId === groupKey;
                    if (stillCopy && shouldPublish(fresh.syncMode, target, published, state)) {
                        changed = true;
                        progress.wrote = true;
                        const publishResult = await this.systemPublish.execute(target.id);
                        if (publishResult.isFail()) {
                            failure = publishResult.error.message;
                        } else {
                            progress.publishedById.set(menuId, publishResult.value);
                            progress.publishedMenuIds.push(menuId);
                        }
                    }
                }
            }

            const hasError = Object.hasOwn(owner.syncErrors, menuId);
            if (changed || failure !== null || hasError) {
                const ownerResult = await this.owners.update(
                    groupKey,
                    {
                        syncErrors: {
                            [menuId]: failure === null ? null : { message: failure, at: now() }
                        },
                        heartbeatAt: now()
                    },
                    ownerToken
                );
                if (ownerResult.isFail()) {
                    return progress.wrote
                        ? Result.ok(output("continue", progress))
                        : Result.fail(ownerResult.error);
                }
                if (!ownerResult.value) {
                    return Result.ok(output("released", progress));
                }
                owner = ownerResult.value;
            }

            if (input.isCloseToTimeout()) {
                return Result.ok(output("continue", progress));
            }
        }

        return Result.ok(output("finished", progress));
    }
}

export const SyncGroupCopies = SyncGroupCopiesAbstraction.createImplementation({
    implementation: SyncGroupCopiesImpl,
    dependencies: [
        GroupOwnerRepository,
        ListLatestMenusRepository,
        MenuSettingsRecordRepository,
        SyncStateRepository,
        WriteMenuBySystemUseCase,
        SystemPublishMenuUseCase
    ]
});
