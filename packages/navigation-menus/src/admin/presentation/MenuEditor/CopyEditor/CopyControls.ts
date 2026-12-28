import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";
import type { CopyLineVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import type { CopySyncModeVm } from "./abstractions.js";

export interface CopyControlsInput {
    line: CopyLineVm | null;
    readOnlyReason: string | null;
    editable: boolean;
    dirty: boolean;
    sourceLanguageLabel: string;
}

const MODE_NOTES: Record<SyncMode, string> = {
    manual: "Syncs only when you use Sync now",
    draft: "Changes arrive as a draft",
    publish: "Publishes with the original",
    publishWhenTranslated: "Publishes by itself at 100%"
};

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
