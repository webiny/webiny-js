import { randomUUID } from "node:crypto";
import { Result } from "@webiny/feature/api";
import { SyncCopyInBuild as SyncCopyInBuildAbstraction } from "./abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuLanguageMapper } from "~/api/features/MenuLanguageMapper/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { WriteMenuBySystemUseCase } from "~/api/features/WriteMenuBySystem/abstractions.js";
import { SystemPublishMenuUseCase } from "~/api/features/SystemPublishMenu/abstractions.js";
import { NavigationMenuChangedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { generateNodeId } from "~/api/domain/generateNodeId.js";
import { isPublishingMode } from "~/api/domain/isPublishingMode.js";
import { isPublishPending } from "~/api/domain/isPublishPending.js";
import { syncCopyTree } from "~/api/domain/syncCopyTree.js";
import type { CopyTreeChange } from "~/api/domain/syncCopyTree.js";
import { countTranslationFlags } from "~/api/domain/translationFlags.js";
import { flattenNodes } from "~/api/domain/tree.js";
import { collectWatchIds } from "~/api/domain/watchIds.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuGroupOwnerPatch } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type {
    NavigationMenuSyncState,
    NavigationMenuSyncStatePatch
} from "~/api/domain/NavigationMenuSyncState.js";

const now = (): string => new Date().toISOString();

const unique = (values: string[]): string[] => Array.from(new Set(values));

/** A pending publish the copy's mode allows (spec 5.9); `latest` is the revision to publish. */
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

class SyncCopyInBuildImpl implements SyncCopyInBuildAbstraction.Interface {
    constructor(
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly latestMenus: ListLatestMenusRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly syncStates: SyncStateRepository.Interface,
        private readonly mapper: MenuLanguageMapper.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface,
        private readonly writeMenu: WriteMenuBySystemUseCase.Interface,
        private readonly systemPublish: SystemPublishMenuUseCase.Interface
    ) {}

    async execute(
        input: SyncCopyInBuildAbstraction.Input
    ): Promise<Result<SyncCopyInBuildAbstraction.Output, NavigationMenuPersistenceError>> {
        const { groupKey, ownerToken, record, latest, plan } = input;
        const menuId = record.menuId;
        const turn: SyncCopyInBuildAbstraction.Output = {
            status: "done",
            owner: input.owner,
            state: input.state,
            published: null,
            wrote: false
        };
        /** Set: the copy's turn failed; null: it succeeded. */
        let failure: string | null = null;
        /** A write or publish of this copy that the owner record must follow. */
        let changed = false;
        /** An editor saved the copy after the step's read: the copy is left unhandled. */
        let editorChanged = false;
        let written: NavigationMenu | null = null;
        /** The forced sync request this turn handled. */
        let handledAt: string | undefined = undefined;

        // A copy the task sees for the first time gets its sync state.
        if (!turn.state) {
            const createdResult = await this.syncStates.update(menuId, {
                lastSyncedSourceHash: record.clonedSourceHash
            });
            turn.wrote = true;
            if (createdResult.isFail()) {
                failure = createdResult.error.message;
            } else {
                turn.state = createdResult.value;
            }
        }

        // The copy's tree synced from its source, in the copy's language.
        let synced: CopyTreeChange | null = null;
        if (turn.state && failure === null && plan) {
            const mappedResult = await this.mapper.execute(
                flattenNodes(plan.source.tree),
                latest.language ?? ""
            );
            if (mappedResult.isFail()) {
                failure = mappedResult.error.message;
            } else {
                synced = syncCopyTree({
                    sourceTree: plan.source.tree,
                    previousSourceTree: plan.previousSourceTree,
                    copyTree: latest.tree,
                    mapped: mappedResult.value,
                    getType: type => this.nodeTypes.get(type),
                    translatableFieldIds: this.nodeFields
                        .list()
                        .filter(field => field.translatable)
                        .map(field => field.fieldId),
                    createNodeId: generateNodeId
                });
            }
        }

        const publishing = isPublishingMode(record.syncMode);
        const adoptRequestedAt = record.adoptRequestedAt;
        const adoptPending =
            publishing &&
            !!adoptRequestedAt &&
            adoptRequestedAt > (turn.state?.adoptHandledAt ?? "");
        const tree = synced?.changed ? synced.tree : null;

        // System write, in the write order of spec 5.9: (1) the next stamp (publishing modes),
        // (2) the revision, (3) the stamp pending, the adopt and the sync handled.
        if (turn.state && failure === null && (adoptPending || tree)) {
            const state = turn.state;
            const stamp = randomUUID();
            const write: WriteMenuBySystemUseCase.Input = { menuId, systemStamp: stamp };
            const done: NavigationMenuSyncStatePatch = {};
            if (publishing) {
                done.pendingStamp = stamp;
                done.nextStamp = null;
            }
            if (adoptPending) {
                done.adoptHandledAt = adoptRequestedAt;
            }
            if (plan) {
                done.lastSyncedSourceHash = plan.source.hash;
            }
            if (tree) {
                write.content = {
                    tree,
                    base: { revisionId: latest.id, savedOn: latest.savedOn }
                };
                done.systemWatchIds = unique([
                    ...state.systemWatchIds,
                    ...collectWatchIds(tree, type => this.nodeTypes.get(type))
                ]);
            }

            // (1) The next stamp.
            if (publishing) {
                const ownerBeforeStamp = await this.owners.get(groupKey);
                if (ownerBeforeStamp.isFail()) {
                    return input.wroteBefore || turn.wrote
                        ? Result.ok({ ...turn, status: "continue" })
                        : Result.fail(ownerBeforeStamp.error);
                }
                if (ownerBeforeStamp.value?.ownerToken !== ownerToken) {
                    return Result.ok({ ...turn, status: "released" });
                }
                turn.owner = ownerBeforeStamp.value;
                changed = true;
                turn.wrote = true;
                const nextResult = await this.syncStates.update(menuId, { nextStamp: stamp });
                if (nextResult.isFail()) {
                    failure = nextResult.error.message;
                } else {
                    turn.state = nextResult.value;
                }
            }

            // (2) The revision with that stamp.
            if (failure === null) {
                const ownerBeforeWrite = await this.owners.get(groupKey);
                if (ownerBeforeWrite.isFail()) {
                    return input.wroteBefore || turn.wrote
                        ? Result.ok({ ...turn, status: "continue" })
                        : Result.fail(ownerBeforeWrite.error);
                }
                if (ownerBeforeWrite.value?.ownerToken !== ownerToken) {
                    return Result.ok({ ...turn, status: "released" });
                }
                turn.owner = ownerBeforeWrite.value;
                turn.wrote = true;
                const writeResult = await this.writeMenu.execute(write);
                if (writeResult.isFail()) {
                    if (writeResult.error instanceof NavigationMenuChangedError) {
                        editorChanged = true;
                    } else {
                        failure = writeResult.error.message;
                    }
                } else {
                    changed = true;
                    written = writeResult.value;
                }
            }

            // (3) The stamp is pending, the adopt and the sync handled.
            if (written) {
                const doneResult = await this.syncStates.update(menuId, done);
                if (doneResult.isFail()) {
                    failure = doneResult.error.message;
                } else {
                    turn.state = doneResult.value;
                    handledAt = plan?.forcedAt;
                }
            }
        } else if (turn.state && failure === null && plan && synced) {
            // A sync that changed nothing records the source it saw.
            if (plan.source.hash !== turn.state.lastSyncedSourceHash) {
                changed = true;
                turn.wrote = true;
                const hashResult = await this.syncStates.update(menuId, {
                    lastSyncedSourceHash: plan.source.hash
                });
                if (hashResult.isFail()) {
                    failure = hashResult.error.message;
                } else {
                    turn.state = hashResult.value;
                }
            }
            if (failure === null) {
                handledAt = plan.forcedAt;
            }
        }

        // Publish per the copy's mode, checked again on the directly read record and, without a
        // write in this turn, on the directly read latest revision of a `publishWhenTranslated` copy.
        const published = input.published;
        if (
            failure === null &&
            !editorChanged &&
            shouldPublish(record.syncMode, written ?? latest, published, turn.state)
        ) {
            const ownerBeforePublish = await this.owners.get(groupKey);
            if (ownerBeforePublish.isFail()) {
                return input.wroteBefore || turn.wrote
                    ? Result.ok({ ...turn, status: "continue" })
                    : Result.fail(ownerBeforePublish.error);
            }
            if (ownerBeforePublish.value?.ownerToken !== ownerToken) {
                return Result.ok({ ...turn, status: "released" });
            }
            turn.owner = ownerBeforePublish.value;

            const freshResult = await this.settingsRecords.get(menuId);
            if (freshResult.isFail()) {
                failure = freshResult.error.message;
            } else {
                const fresh = freshResult.value;
                const stillCopy = !!fresh && !!fresh.source && fresh.groupId === groupKey;
                let target: NavigationMenu | null = written ?? latest;
                if (stillCopy && !written && fresh.syncMode === "publishWhenTranslated") {
                    const rereadResult = await this.latestMenus.execute([menuId]);
                    if (rereadResult.isFail()) {
                        failure = rereadResult.error.message;
                        target = null;
                    } else {
                        target = rereadResult.value[0] ?? null;
                    }
                }
                if (
                    stillCopy &&
                    target &&
                    shouldPublish(fresh.syncMode, target, published, turn.state)
                ) {
                    changed = true;
                    turn.wrote = true;
                    const publishResult = await this.systemPublish.execute(target.id);
                    if (publishResult.isFail()) {
                        failure = publishResult.error.message;
                    } else {
                        turn.published = publishResult.value;
                    }
                }
            }
        }

        // The owner record follows the turn; an unhandled copy keeps its `syncErrors` entry.
        const hasError = !editorChanged && Object.hasOwn(turn.owner.syncErrors, menuId);
        if (changed || failure !== null || hasError || handledAt !== undefined) {
            const patch: NavigationMenuGroupOwnerPatch = { heartbeatAt: now() };
            if (!editorChanged) {
                patch.syncErrors = {
                    [menuId]: failure === null ? null : { message: failure, at: now() }
                };
            }
            if (handledAt !== undefined) {
                patch.syncHandledAt = { [menuId]: handledAt };
            }
            const ownerResult = await this.owners.update(groupKey, patch, ownerToken);
            if (ownerResult.isFail()) {
                return input.wroteBefore || turn.wrote
                    ? Result.ok({ ...turn, status: "continue" })
                    : Result.fail(ownerResult.error);
            }
            if (!ownerResult.value) {
                return Result.ok({ ...turn, status: "released" });
            }
            turn.owner = ownerResult.value;
        }

        return Result.ok({ ...turn, status: editorChanged ? "changed" : "done" });
    }
}

export const SyncCopyInBuild = SyncCopyInBuildAbstraction.createImplementation({
    implementation: SyncCopyInBuildImpl,
    dependencies: [
        GroupOwnerRepository,
        ListLatestMenusRepository,
        MenuSettingsRecordRepository,
        SyncStateRepository,
        MenuLanguageMapper,
        NodeTypeRegistry,
        NodeFieldRegistry,
        WriteMenuBySystemUseCase,
        SystemPublishMenuUseCase
    ]
});
