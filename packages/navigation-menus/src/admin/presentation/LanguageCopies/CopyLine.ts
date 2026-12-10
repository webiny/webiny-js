import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuSourceChange, MenuSourceChangeKind } from "~/admin/domain/MenuSourceChange.js";
import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";
import { SHARED_REASONS } from "../sharedReasons.js";
import { STATUS_TAGS } from "../statusTag.js";
import type { StatusTag } from "../statusTag.js";
import type {
    CopyLineVm,
    CopyProgressVm,
    CopyTagVm,
    SourceChangesVm,
    SourceChangeVm,
    SyncModeOptionVm,
    SyncModeSelectOptionVm
} from "./abstractions.js";

// Placeholder (Decision 6): the editor's next Save would fail as stale after a sync write.
export const DIRTY_REASON = "Save or discard your changes first.";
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
    canEdit: boolean;
    canPublish: boolean;
}

/** The state of the line's last action ("Sync now", a mode change). */
export interface CopyLineAction {
    busy: boolean;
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
        const syncModeOptions = this.syncModeOptions();
        return {
            menuId: copy.menuId,
            languageLabel: this.input.languageLabel,
            status: CopyLine.statusTag(copy.status),
            tags: this.tags(),
            progress: this.progress(),
            syncMode: copy.syncMode,
            syncModeOptions,
            syncModeSelectOptions: this.syncModeSelectOptions(
                syncModeOptions,
                option !== undefined
            ),
            syncModeDescription: option?.description ?? null,
            syncModeNote: this.syncModeNote(),
            syncModeDisabled: !this.input.permissions.canEdit || !option || action.busy,
            syncNowDisabledReason: this.syncNowDisabledReason(),
            busy: action.busy,
            actionError: action.error,
            syncError: copy.syncError ? `Sync failed: ${copy.syncError.message}` : null,
            changes: this.changes()
        };
    }

    private tags(): CopyTagVm[] {
        const copy = this.input.copy;
        const tags: CopyTagVm[] = [];
        // The live tree is the flagged one whatever the mode (Decision 6, answer 16).
        if (copy.status === "published" && copy.flags.needsTranslation > 0) {
            tags.push({
                text: `Live with ${copy.flags.needsTranslation} untranslated titles`,
                variant: "warning-light",
                tooltip: null
            });
        }
        if (copy.syncMode === "manual" && copy.sourceHasChanges) {
            tags.push({ text: "Original has changes", variant: "warning-light", tooltip: null });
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

    private publishingDisabledReason(): string | null {
        if (!this.input.permissions.canPublish) {
            return SHARED_REASONS.notAllowedToPublish;
        }
        if (this.input.dirty) {
            return DIRTY_REASON;
        }
        return null;
    }

    private syncModeOptions(): SyncModeOptionVm[] {
        const publishingDisabled = this.publishingDisabledReason() !== null;
        return SYNC_MODE_OPTIONS.map(option => ({
            value: option.value,
            label: option.label,
            description: option.description,
            disabled: option.publishing && publishingDisabled
        }));
    }

    private syncModeSelectOptions(
        options: SyncModeOptionVm[],
        known: boolean
    ): SyncModeSelectOptionVm[] {
        if (!known) {
            const syncMode = this.input.copy.syncMode;
            return [{ label: syncMode, value: syncMode, disabled: false }];
        }
        return options.map(option => ({
            label: option.label,
            value: option.value,
            disabled: option.disabled
        }));
    }

    private syncModeNote(): string | null {
        if (!this.input.permissions.canEdit) {
            // Placeholder: the whole select is disabled.
            return SHARED_REASONS.notAllowedToEdit;
        }
        return this.publishingDisabledReason();
    }

    private syncNowDisabledReason(): string | null {
        if (!this.input.permissions.canEdit) {
            return SHARED_REASONS.notAllowedToEdit;
        }
        if (this.input.copy.syncPending) {
            return SYNC_PENDING_REASON;
        }
        if (this.input.dirty) {
            return DIRTY_REASON;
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
            error: state?.error ?? null,
            items: items.map<SourceChangeVm>(change => ({
                kindText: CHANGE_KINDS[change.kind].text,
                variant: CHANGE_KINDS[change.kind].variant,
                title: change.title ?? UNTITLED
            }))
        };
    }
}
