import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";
import type { MenuSourceChangeKind } from "~/admin/domain/MenuSourceChange.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";
import { MenuActionState } from "~/admin/domain/MenuActionState.js";
import type { MenuActionSubject } from "~/admin/domain/MenuActionState.js";
import { NODE_SETTING_LABELS } from "~/admin/domain/nodeSettingLabels.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import { STATUS_TAGS } from "~/admin/presentation/statusTag.js";
import { STATUS_LIGHT } from "~/admin/presentation/statusTag.js";
import type { StatusTag } from "~/admin/presentation/statusTag.js";
import type { CopyLineVm } from "./abstractions.js";
import type { CopyProgressVm } from "./abstractions.js";
import type { CopyTagVm } from "./abstractions.js";
import type { SourceChangesVm } from "./abstractions.js";
import type { SourceChangeVm } from "./abstractions.js";
import type { SyncModeSelectOptionVm } from "./abstractions.js";

const SYNC_PENDING_REASON = "A sync is already requested.";
const SYNC_NOW_TEXT = "Sync now";
const SYNCING_TEXT = "Syncing…";
const TRY_AGAIN_TEXT = "Try again";

const CHANGE_KINDS: Record<MenuSourceChangeKind, CopyTagVm> = {
    added: { text: "Added", variant: "success-light", tooltip: null },
    moved: { text: "Moved", variant: "neutral-muted", tooltip: null },
    renamed: { text: "Renamed", variant: "neutral-muted", tooltip: null },
    relinked: { text: "Relinked", variant: "neutral-muted", tooltip: null },
    settings: { text: "Settings changed", variant: "neutral-muted", tooltip: null },
    removed: { text: "Removed", variant: "destructive-light", tooltip: null }
};

/** The order of a row's tags. */
const CHANGE_KIND_ORDER: MenuSourceChangeKind[] = [
    "added",
    "moved",
    "renamed",
    "relinked",
    "settings",
    "removed"
];

const MAX_SETTING_LABELS = 3;

/** The title shown for a change of a node without a title. */
const UNTITLED = "Untitled";

export interface CopyLinePermissions {
    canCreate: boolean;
    canEdit: boolean;
    canDelete: boolean;
    canPublish: boolean;
}

/** The state of the line's last action ("Sync now", a mode change). */
export interface CopyLineAction {
    busy: boolean;
    /** "Sync now" runs (not a mode change). */
    syncing: boolean;
    error: string | null;
}

/** The "What changed" accordion item of one copy; `items` is `null` until loaded. */
export interface SourceChangesState {
    open: boolean;
    loading: boolean;
    error: string | null;
    items: MenuSourceChange[] | null;
}

export interface CopyLineInput {
    copy: MenuCopyItem;
    languageLabel: string;
    /** The original's language label, for the "What changed" title. */
    sourceLanguageLabel: string;
    permissions: CopyLinePermissions;
    dirty: boolean;
    /** The host saves: every write of the line waits. */
    saving: boolean;
    action: CopyLineAction;
    changes: SourceChangesState | null;
}

export class CopyLine {
    private constructor(private readonly input: CopyLineInput) {}

    static from(input: CopyLineInput): CopyLine {
        return new CopyLine(input);
    }

    /** A menu status (`draft`, `published`, `unpublished`) as the shared status tag. */
    static statusTag(status: string): StatusTag {
        if (status === "published") {
            return STATUS_TAGS.published;
        }
        if (status === "unpublished") {
            return STATUS_TAGS.unpublished;
        }
        return STATUS_TAGS.draft;
    }

    toVm(): CopyLineVm {
        const { copy, action } = this.input;
        const option = SYNC_MODE_OPTIONS.find(item => item.value === copy.syncMode);
        const subject: MenuActionSubject = {
            isRoot: false,
            duplicating: false,
            duplicate: null,
            hasUnsavedChanges: this.input.dirty
        };
        const actions = MenuActionState.from(subject, this.input.permissions);
        let canDetach = actions.canDetach;
        let detachDisabledReason = actions.detachDisabledReason;
        if (canDetach && this.input.saving) {
            canDetach = false;
            detachDisabledReason = SHARED_REASONS.saving;
        }
        return {
            menuId: copy.menuId,
            languageLabel: this.input.languageLabel,
            status: CopyLine.statusTag(copy.status),
            tags: this.tags(),
            progress: this.progress(),
            syncMode: copy.syncMode,
            blockedSyncModes: this.blockedSyncModes(),
            syncModeSelectOptions: this.syncModeSelectOptions(option !== undefined),
            syncModeDescription: option?.description ?? null,
            syncModeNote: this.syncModeNote(),
            syncModeDisabled:
                !this.input.permissions.canEdit || !option || action.busy || this.input.saving,
            syncNowDisabledReason: this.syncNowDisabledReason(),
            canDetach,
            detachDisabledReason,
            busy: action.busy,
            syncing: action.syncing,
            syncNowText: action.syncing ? SYNCING_TEXT : SYNC_NOW_TEXT,
            retryText: action.syncing ? SYNCING_TEXT : TRY_AGAIN_TEXT,
            actionError: action.error,
            syncError: copy.syncError,
            changes: this.changes()
        };
    }

    private tags(): CopyTagVm[] {
        const copy = this.input.copy;
        const tags: CopyTagVm[] = [];
        // The source can differ only in what a sync leaves alone, and then the loaded list is empty.
        const state = this.input.changes;
        const nothingToSync = state?.items?.length === 0 && !state.error;
        if (copy.syncMode === "manual" && copy.sourceHasChanges && !nothingToSync) {
            tags.push({ text: "Original has changes", variant: STATUS_LIGHT, tooltip: null });
        }
        if (copy.syncMode === "manual" && copy.syncRecommended) {
            tags.push({
                text: "Sync recommended",
                variant: "warning-light",
                tooltip: "A revision of this copy was deleted, so synced changes may be missing."
            });
        }
        if (copy.syncPending) {
            tags.push({ text: "Sync requested", variant: "neutral-muted", tooltip: null });
        }
        if (copy.publishPending) {
            tags.push({ text: "Publish pending", variant: "neutral-muted", tooltip: null });
        }
        // The live tree is the flagged one whatever the mode; the tag goes last.
        if (copy.status === "published" && copy.flags.needsTranslation > 0) {
            const count = copy.flags.needsTranslation;
            const noun = count === 1 ? "title" : "titles";
            tags.push({
                text: `Live with ${count} untranslated ${noun}`,
                variant: "warning-light",
                tooltip: null
            });
        }
        return tags;
    }

    private progress(): CopyProgressVm | null {
        const { nodes, translated } = this.input.copy.flags;
        if (nodes === 0) {
            return null;
        }
        return {
            percent: Math.round((translated / nodes) * 100),
            text: `${translated} of ${nodes} nodes translated`
        };
    }

    private publishingPermissionReason(): string | null {
        if (!this.input.permissions.canPublish) {
            return SHARED_REASONS.publishingNotAllowed;
        }
        return null;
    }

    private publishingStateReason(): string | null {
        if (this.input.dirty) {
            return SHARED_REASONS.publishingNeedsSave;
        }
        return null;
    }

    // Only the unsaved-changes state blocks a pick; the options stay enabled and the note says why.
    private blockedSyncModes(): SyncMode[] {
        if (this.publishingStateReason() === null) {
            return [];
        }
        const publishing = SYNC_MODE_OPTIONS.filter(option => option.publishing);
        return publishing.map(option => option.value);
    }

    private syncModeSelectOptions(known: boolean): SyncModeSelectOptionVm[] {
        if (!known) {
            const syncMode = this.input.copy.syncMode;
            return [{ label: syncMode, value: syncMode, disabled: false }];
        }
        const permitted = this.input.permissions.canPublish;
        return SYNC_MODE_OPTIONS.map(option => ({
            label: option.label,
            value: option.value,
            disabled: option.publishing && !permitted
        }));
    }

    private syncModeNote(): string | null {
        if (!this.input.permissions.canEdit) {
            return SHARED_REASONS.notAllowedToEdit;
        }
        return this.publishingPermissionReason() ?? this.publishingStateReason();
    }

    private syncNowDisabledReason(): string | null {
        if (!this.input.permissions.canEdit) {
            return SHARED_REASONS.notAllowedToEdit;
        }
        if (this.input.saving) {
            return SHARED_REASONS.saving;
        }
        if (this.input.copy.syncPending) {
            return SYNC_PENDING_REASON;
        }
        if (this.input.dirty) {
            return SHARED_REASONS.saveOrDiscardFirst;
        }
        return null;
    }

    private changes(): SourceChangesVm | null {
        if (!this.input.copy.sourceHasChanges) {
            return null;
        }
        const state = this.input.changes;
        const items = state?.items ?? [];
        return {
            title: `What changed in ${this.input.sourceLanguageLabel} since the last sync`,
            open: state?.open ?? false,
            loading: state?.loading ?? false,
            loaded: state?.items != null,
            error: state?.error ?? null,
            items: CopyLine.changeRows(items)
        };
    }

    /** One row per node, in the order in which the nodes first appear. */
    private static changeRows(items: MenuSourceChange[]): SourceChangeVm[] {
        const nodes = new Map<string, MenuSourceChange[]>();
        for (const change of items) {
            const key = `${change.sourceNodeId}:${change.nodeId ?? ""}`;
            const changes = nodes.get(key) ?? [];
            changes.push(change);
            nodes.set(key, changes);
        }
        return [...nodes].map(([key, changes]) => {
            const kinds = changes.map(change => change.kind);
            const ordered = CHANGE_KIND_ORDER.filter(kind => kinds.includes(kind));
            return {
                key,
                title: changes[0].title ?? UNTITLED,
                description: CopyLine.changeDescription(changes),
                tags: ordered.map(kind => CHANGE_KINDS[kind])
            };
        });
    }

    private static changeDescription(changes: MenuSourceChange[]): string | null {
        const labels: string[] = [];
        for (const change of changes) {
            for (const setting of change.settings ?? []) {
                labels.push(NODE_SETTING_LABELS[setting]);
            }
            labels.push(...(change.fieldLabels ?? []));
        }
        if (labels.length === 0) {
            return null;
        }
        const shown = labels.slice(0, MAX_SETTING_LABELS).join(", ");
        const more = labels.length - MAX_SETTING_LABELS;
        if (more > 0) {
            return `${shown} and ${more} more`;
        }
        return shown;
    }
}
