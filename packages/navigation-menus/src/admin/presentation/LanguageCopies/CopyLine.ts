import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";
import type { MenuSourceChangeKind } from "~/admin/domain/MenuSourceChange.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";
import { menuActionState } from "../menuActionState.js";
import type { MenuActionSubject } from "../menuActionState.js";
import { SHARED_REASONS } from "../sharedReasons.js";
import { STATUS_TAGS } from "../statusTag.js";
import { STATUS_LIGHT } from "../statusTag.js";
import type { StatusTag } from "../statusTag.js";
import type { CopyLineVm } from "./abstractions.js";
import type { CopyProgressVm } from "./abstractions.js";
import type { CopyTagVm } from "./abstractions.js";
import type { SourceChangesVm } from "./abstractions.js";
import type { SourceChangeVm } from "./abstractions.js";
import type { SyncModeSelectOptionVm } from "./abstractions.js";

const SYNC_PENDING_REASON = "A sync is already requested.";

// The kind texts are from Decision 6; the variants are a designer question.
const CHANGE_KINDS: Record<MenuSourceChangeKind, CopyTagVm> = {
    added: { text: "Added", variant: "success-light", tooltip: null },
    moved: { text: "Moved", variant: "neutral-muted", tooltip: null },
    renamed: { text: "Renamed", variant: "neutral-muted", tooltip: null },
    relinked: { text: "Relinked", variant: "neutral-muted", tooltip: null },
    removed: { text: "Removed", variant: "destructive-light", tooltip: null }
};

/** Placeholder for a change of a node without a title. */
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
    /** The host has unsaved changes of this copy (Decision 6, I3). */
    dirty: boolean;
    /** The host saves: every write of the line waits. */
    saving: boolean;
    action: CopyLineAction;
    changes: SourceChangesState | null;
}

/** One copy line of the language copies drawer, with the Decision 6 tag and disable rules. */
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
        // A drawer opens only for a group that is not duplicating (Decision 12).
        const subject: MenuActionSubject = {
            isRoot: false,
            duplicating: false,
            duplicate: null,
            hasUnsavedChanges: this.input.dirty
        };
        const actions = menuActionState(subject, this.input.permissions);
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
            actionError: action.error,
            syncError: copy.syncError,
            changes: this.changes()
        };
    }

    private tags(): CopyTagVm[] {
        const copy = this.input.copy;
        const tags: CopyTagVm[] = [];
        if (copy.syncMode === "manual" && copy.sourceHasChanges) {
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
        // The live tree is the flagged one whatever the mode (Decision 6, answer 16); the tag goes last.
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

    // Only the unsaved-changes state blocks a pick; the options stay enabled and the note says why (Decision 7).
    private blockedSyncModes(): SyncMode[] {
        if (this.publishingStateReason() === null) {
            return [];
        }
        const publishing = SYNC_MODE_OPTIONS.filter(option => option.publishing);
        return publishing.map(option => option.value);
    }

    // A publishing option is disabled without the publish permission (answer 120).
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
            // Placeholder: the whole select is disabled.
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
            items: items.map<SourceChangeVm>(change => ({
                kindText: CHANGE_KINDS[change.kind].text,
                variant: CHANGE_KINDS[change.kind].variant,
                title: change.title ?? UNTITLED
            }))
        };
    }
}
