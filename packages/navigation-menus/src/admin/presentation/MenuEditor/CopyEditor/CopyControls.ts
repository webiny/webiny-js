import type { CopyLineVm } from "../../LanguageCopies/abstractions.js";
import { SHARED_REASONS } from "../../sharedReasons.js";
import type { CopySyncModeVm } from "./abstractions.js";

export interface CopyControlsInput {
    /** The open copy's line; null without a copy. */
    line: CopyLineVm | null;
    /** Why the editor is read-only; null when it is not, and while saving. */
    readOnlyReason: string | null;
    /** Active, not read-only and not saving. */
    editable: boolean;
    dirty: boolean;
}

// Placeholders (7g Decision 6; the designer list).
const MODE_NOTES: Record<string, string> = {
    manual: "Syncs when you use Sync now",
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
            busy: line.busy
        };
    }

    /** What the copy's sync mode does; null without a copy line and for a mode with no note. */
    modeNote(): string | null {
        const { line } = this.input;
        if (!line || !Object.hasOwn(MODE_NOTES, line.syncMode)) {
            return null;
        }
        return MODE_NOTES[line.syncMode];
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
