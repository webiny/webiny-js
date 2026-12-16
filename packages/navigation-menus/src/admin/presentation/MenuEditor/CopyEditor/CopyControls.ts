import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";
import type { CopyLineVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import type { CopySyncModeVm } from "./abstractions.js";

export interface CopyControlsInput {
    /** The open copy's line; null without a copy. */
    line: CopyLineVm | null;
    /** Why the editor is read-only; null when it is not, and while saving. */
    readOnlyReason: string | null;
    /** Active, not read-only and not saving. */
    editable: boolean;
    dirty: boolean;
    /** The original's language name; empty when unknown. */
    sourceLanguageLabel: string;
}

const MODE_NOTES: Record<SyncMode, string> = {
    manual: "Syncs only when you use Sync now",
    draft: "Changes arrive as a draft",
    publish: "Publishes with the original",
    publishWhenTranslated: "Publishes by itself at 100%"
};

/** The toolbar's mode and "Sync now" and the Restore buttons; the read-only reason wins. */
export class CopyControls {
    private constructor(private readonly input: CopyControlsInput) {}

    static from(input: CopyControlsInput): CopyControls {
        return new CopyControls(input);
    }

    syncModeVm(): CopySyncModeVm | null {
        const { line, readOnlyReason, editable } = this.input;
        if (!line) {
            return null;
        }
        return {
            value: line.syncMode,
            options: line.syncModeSelectOptions,
            disabled: line.syncModeDisabled || !editable,
            note: readOnlyReason ?? line.syncModeNote,
            syncNowDisabledReason: readOnlyReason ?? line.syncNowDisabledReason,
            busy: line.busy,
            syncing: line.syncing,
            syncNowText: line.syncNowText
        };
    }

    /** What the copy's sync mode does; null without a copy line and for a mode with no note. */
    modeNote(): string | null {
        const { line } = this.input;
        // An unknown stored mode has no option, so no note.
        const option = SYNC_MODE_OPTIONS.find(item => item.value === line?.syncMode);
        if (!option) {
            return null;
        }
        const { sourceLanguageLabel } = this.input;
        if (option.value === "draft" && sourceLanguageLabel) {
            return `Changes from ${sourceLanguageLabel} arrive as a draft`;
        }
        return MODE_NOTES[option.value];
    }

    /** Null when Restore is enabled, and while saving or restoring (the view reads `editable`). */
    restoreDisabledReason(): string | null {
        if (!this.input.editable) {
            return this.input.readOnlyReason;
        }
        if (this.input.dirty) {
            return SHARED_REASONS.saveOrDiscardFirst;
        }
        return null;
    }
}
