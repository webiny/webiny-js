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
