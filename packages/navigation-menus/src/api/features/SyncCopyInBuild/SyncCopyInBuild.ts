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
import { DEFAULT_SYNC_MODE } from "~/api/domain/defaultSyncMode.js";
import { isPublishingMode } from "~/api/domain/isPublishingMode.js";
import { isPublishPending } from "~/api/domain/isPublishPending.js";
import type { MappedNodeData } from "~/api/domain/MappedNodeData.js";
import type { CopyTreeChange } from "~/api/domain/syncCopyTree.js";
import { syncErrorMessage } from "~/api/domain/syncErrorMessage.js";
import { copyTreeNodesToMap } from "~/api/domain/updateCopyTree.js";
import { updateCopyTree } from "~/api/domain/updateCopyTree.js";
import type { CopyTreeRemap } from "~/api/domain/updateCopyTree.js";
import type { CopyTreeSync } from "~/api/domain/updateCopyTree.js";
import { countTranslationFlags } from "~/api/domain/translationFlags.js";
import { collectWatchIds } from "~/api/domain/watchIds.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuGroupOwnerPatch } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuSyncStatePatch } from "~/api/domain/NavigationMenuSyncState.js";

const now = (): string => new Date().toISOString();

const unique = (values: string[]): string[] => Array.from(new Set(values));

/** A pending publish the copy's mode allows; `latest` is the revision to publish. */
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

interface ISystemWriteInput {
    latest: NavigationMenu;
    stamp: string;
    publishing: boolean;
    /** Set when an adopt is pending. */
    adoptRequestedAt?: string;
    /** The source hash of a sync in this turn. */
    sourceHash?: string;
    /** Null: only the stamp is written (adopt). */
    tree: NavigationMenuNode[] | null;
    systemWatchIds: string[];
}

interface ISystemWrite {
    write: WriteMenuBySystemUseCase.Input;
    /** The stamp pending, the adopt and the sync handled. */
    done: NavigationMenuSyncStatePatch;
}

const systemWrite = (input: ISystemWriteInput): ISystemWrite => {
    const { latest, stamp, tree } = input;
    const write: WriteMenuBySystemUseCase.Input = { menuId: latest.menuId, systemStamp: stamp };
    const done: NavigationMenuSyncStatePatch = {};
    if (input.publishing) {
        done.pendingStamp = stamp;
        done.nextStamp = null;
    }
    if (input.adoptRequestedAt) {
        done.adoptHandledAt = input.adoptRequestedAt;
    }
    if (input.sourceHash) {
        done.lastSyncedSourceHash = input.sourceHash;
    }
    if (tree) {
        write.content = { tree, base: { revisionId: latest.id, savedOn: latest.savedOn } };
        done.systemWatchIds = input.systemWatchIds;
    }
    return { write, done };
};

/** The owner record after the turn; an unhandled copy keeps its `syncErrors` entry. */
const ownerPatch = (
    menuId: string,
    failure: string | null,
    editorChanged: boolean,
    handledAt: string | undefined
): NavigationMenuGroupOwnerPatch => {
    const patch: NavigationMenuGroupOwnerPatch = { heartbeatAt: now() };
    if (!editorChanged) {
        patch.syncErrors = { [menuId]: failure === null ? null : { message: failure, at: now() } };
    }
    if (handledAt !== undefined) {
        patch.syncHandledAt = { [menuId]: handledAt };
    }
    return patch;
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
        const { groupKey, ownerToken, record, latest, plan, remap } = input;
        const menuId = record.menuId;
        const turn: SyncCopyInBuildAbstraction.Output = {
            status: "done",
            owner: input.owner,
            state: input.state,
            latest,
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
            const ownerBeforeState = await this.owners.get(groupKey);
            if (ownerBeforeState.isFail()) {
                if (input.wroteBefore) {
                    return Result.ok({ ...turn, status: "continue" });
                }
                return Result.fail(ownerBeforeState.error);
            }
            if (ownerBeforeState.value?.ownerToken !== ownerToken) {
                return Result.ok({ ...turn, status: "released" });
            }
            turn.owner = ownerBeforeState.value;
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

        /*
         * The copy's tree synced from its source and re-mapped, in the copy's language: one
         * mapping call per turn.
         */
        const sync: CopyTreeSync | null = plan
            ? { sourceTree: plan.source.tree, previousSourceTree: plan.previousSourceTree }
            : null;
        const remapping: CopyTreeRemap | null = remap
            ? { sourceTree: remap.source.tree, deadNodeIds: remap.deadNodeIds }
            : null;
        let change: CopyTreeChange | null = null;
        const canMap = turn.state && failure === null;
        const toMap = canMap ? copyTreeNodesToMap(latest.tree, sync, remapping) : null;
        let mapped: MappedNodeData = new Map();
        if (toMap) {
            const mappedResult = await this.mapper.execute(toMap, latest.language ?? "");
            if (mappedResult.isFail()) {
                failure = mappedResult.error.message;
            } else {
                mapped = mappedResult.value;
            }
        }
        if (turn.state && failure === null && (sync || remapping)) {
            change = updateCopyTree({
                copyTree: latest.tree,
                sync,
                remap: remapping,
                mapped,
                getType: type => this.nodeTypes.get(type),
                translatableFieldIds: this.nodeFields
                    .list()
                    .filter(field => field.translatable)
                    .map(field => field.fieldId),
                createNodeId: generateNodeId
            });
        }

        const syncMode = record.syncMode ?? DEFAULT_SYNC_MODE;
        const publishing = isPublishingMode(syncMode);
        const adoptRequestedAt = record.adoptRequestedAt;
        const adoptPending =
            publishing &&
            !!adoptRequestedAt &&
            adoptRequestedAt > (turn.state?.adoptHandledAt ?? "");
        const tree = change?.changed ? change.tree : null;

        /*
         * System write, in this order: the next stamp (publishing modes), the revision, then
         * the stamp pending, the adopt and the sync handled.
         */
        if (turn.state && failure === null && (adoptPending || tree)) {
            /*
             * A built copy keeps watching its built tree until the next build; without a
             * build the written tree is all there is to watch.
             */
            let systemWatchIds: string[] = [];
            if (tree) {
                const builtWatchIds = input.hasBuild ? turn.state.systemWatchIds : [];
                const treeWatchIds = collectWatchIds(tree, type => this.nodeTypes.get(type));
                systemWatchIds = unique([...builtWatchIds, ...treeWatchIds]);
            }
            const { write, done } = systemWrite({
                latest,
                stamp: randomUUID(),
                publishing,
                adoptRequestedAt: adoptPending ? adoptRequestedAt : undefined,
                sourceHash: plan?.source.hash,
                tree,
                systemWatchIds
            });

            // The next stamp.
            if (publishing) {
                const ownerBeforeStamp = await this.owners.get(groupKey);
                if (ownerBeforeStamp.isFail()) {
                    if (input.wroteBefore || turn.wrote) {
                        return Result.ok({ ...turn, status: "continue" });
                    }
                    return Result.fail(ownerBeforeStamp.error);
                }
                if (ownerBeforeStamp.value?.ownerToken !== ownerToken) {
                    return Result.ok({ ...turn, status: "released" });
                }
                turn.owner = ownerBeforeStamp.value;
                changed = true;
                turn.wrote = true;
                const nextResult = await this.syncStates.update(menuId, {
                    nextStamp: write.systemStamp
                });
                if (nextResult.isFail()) {
                    failure = nextResult.error.message;
                } else {
                    turn.state = nextResult.value;
                }
            }

            // The revision with that stamp.
            if (failure === null) {
                const ownerBeforeWrite = await this.owners.get(groupKey);
                if (ownerBeforeWrite.isFail()) {
                    if (input.wroteBefore || turn.wrote) {
                        return Result.ok({ ...turn, status: "continue" });
                    }
                    return Result.fail(ownerBeforeWrite.error);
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
                        failure = syncErrorMessage(writeResult.error);
                    }
                } else {
                    changed = true;
                    written = writeResult.value;
                    turn.latest = writeResult.value;
                }
            }

            // The stamp is pending, the adopt and the sync handled.
            if (written) {
                const doneResult = await this.syncStates.update(menuId, {
                    ...done,
                    systemSavedOn: written.savedOn,
                    systemWrite: { revisionId: written.id, savedOn: written.savedOn }
                });
                if (doneResult.isFail()) {
                    failure = doneResult.error.message;
                } else {
                    turn.state = doneResult.value;
                    handledAt = plan?.forcedAt;
                }
            }
        } else if (turn.state && failure === null && plan && change) {
            // A sync that changed nothing records the source it saw.
            if (plan.source.hash !== turn.state.lastSyncedSourceHash) {
                const ownerBeforeHash = await this.owners.get(groupKey);
                if (ownerBeforeHash.isFail()) {
                    if (input.wroteBefore || turn.wrote) {
                        return Result.ok({ ...turn, status: "continue" });
                    }
                    return Result.fail(ownerBeforeHash.error);
                }
                if (ownerBeforeHash.value?.ownerToken !== ownerToken) {
                    return Result.ok({ ...turn, status: "released" });
                }
                turn.owner = ownerBeforeHash.value;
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

        /*
         * Completes the sync-state update after a crash between the revision write and that
         * update: the stamp is recorded as pending and the latest revision's `savedOn` as the
         * last system write. An editor save between the crash and this heal is recorded as the
         * system write. A draft-mode crash after the revision write is not detectable (no next
         * stamp) and not healed.
         */
        if (
            turn.state &&
            failure === null &&
            !written &&
            !editorChanged &&
            latest.systemStamp &&
            latest.systemStamp === turn.state.nextStamp
        ) {
            const ownerBeforeHeal = await this.owners.get(groupKey);
            if (ownerBeforeHeal.isFail()) {
                if (input.wroteBefore || turn.wrote) {
                    return Result.ok({ ...turn, status: "continue" });
                }
                return Result.fail(ownerBeforeHeal.error);
            }
            if (ownerBeforeHeal.value?.ownerToken !== ownerToken) {
                return Result.ok({ ...turn, status: "released" });
            }
            turn.owner = ownerBeforeHeal.value;
            changed = true;
            turn.wrote = true;
            const healResult = await this.syncStates.update(menuId, {
                pendingStamp: latest.systemStamp,
                nextStamp: null,
                systemSavedOn: latest.savedOn,
                systemWrite: { revisionId: latest.id, savedOn: latest.savedOn }
            });
            if (healResult.isFail()) {
                failure = healResult.error.message;
            } else {
                turn.state = healResult.value;
            }
        }

        /*
         * Publish per the copy's mode, checked again on the directly read record and, without a
         * write in this turn, on the directly read latest revision of a `publishWhenTranslated` copy.
         */
        const published = input.published;
        if (
            failure === null &&
            !editorChanged &&
            shouldPublish(syncMode, written ?? latest, published, turn.state)
        ) {
            const ownerBeforePublish = await this.owners.get(groupKey);
            if (ownerBeforePublish.isFail()) {
                if (input.wroteBefore || turn.wrote) {
                    return Result.ok({ ...turn, status: "continue" });
                }
                return Result.fail(ownerBeforePublish.error);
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
                const freshMode = fresh?.syncMode ?? DEFAULT_SYNC_MODE;
                let target: NavigationMenu | null = written ?? latest;
                if (stillCopy && !written && freshMode === "publishWhenTranslated") {
                    const rereadResult = await this.latestMenus.execute([menuId]);
                    if (rereadResult.isFail()) {
                        failure = rereadResult.error.message;
                        target = null;
                    } else {
                        target = rereadResult.value[0] ?? null;
                        if (target) {
                            turn.latest = target;
                        }
                    }
                }
                if (
                    stillCopy &&
                    target &&
                    shouldPublish(freshMode, target, published, turn.state)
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
            const patch = ownerPatch(menuId, failure, editorChanged, handledAt);
            const ownerResult = await this.owners.update(groupKey, patch, ownerToken);
            if (ownerResult.isFail()) {
                if (input.wroteBefore || turn.wrote) {
                    return Result.ok({ ...turn, status: "continue" });
                }
                return Result.fail(ownerResult.error);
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
