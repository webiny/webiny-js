import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";

export type ModeSwitchAction = "unpublish" | "rollback";

export interface ModeSwitchTextInput {
    action: ModeSwitchAction;
    languageLabel: string;
    sourceLanguageLabel: string;
    /** `publish` or `publishWhenTranslated`. */
    syncMode: string;
    /** The rolled-back revision; null for an unpublish. */
    version: number | null;
}

export interface ModeSwitchText {
    title: string;
    body: string;
    confirmLabel: string;
}

// Decision 12; the rollback texts are placeholders.
const MODE_LABELS: Record<string, string> = Object.fromEntries(
    SYNC_MODE_OPTIONS.filter(option => option.publishing).map(option => [
        option.value,
        option.label
    ])
);

/** The copies whose unpublish or rollback switches them to Draft mode. */
export const switchesToDraft = (syncMode: string | null): boolean =>
    syncMode !== null && Object.hasOwn(MODE_LABELS, syncMode);

export const modeSwitchText = (input: ModeSwitchTextInput): ModeSwitchText => {
    const { languageLabel, sourceLanguageLabel } = input;
    if (input.action === "rollback") {
        return {
            title: `Publish revision ${input.version} of ${languageLabel}?`,
            body: `Rolling back stops automatic publishing: this copy switches to Draft mode and changes from ${sourceLanguageLabel} arrive as a draft.`,
            confirmLabel: "Publish and switch to Draft"
        };
    }
    const modeLabel = Object.hasOwn(MODE_LABELS, input.syncMode)
        ? MODE_LABELS[input.syncMode]
        : input.syncMode;
    return {
        title: `Unpublish ${languageLabel}?`,
        body: `The menu is removed from the ${languageLabel} website. This copy uses ${modeLabel}, so it switches to Draft mode: changes from ${sourceLanguageLabel} will arrive as a draft and wait for you.`,
        confirmLabel: "Unpublish and switch to Draft"
    };
};

/** The toast after a write result with `syncModeChanged: "draft"` (Decision 12). */
export const SYNC_MODE_DRAFT_TITLE = "Sync mode is now Draft";

export const syncModeDraftMessage = (
    action: ModeSwitchAction,
    version: number | null,
    languageLabel: string
): string => {
    const text = action === "rollback" ? `Rolling back to revision ${version}` : "Unpublishing";
    return `${text} stopped automatic publishing for ${languageLabel}.`;
};
