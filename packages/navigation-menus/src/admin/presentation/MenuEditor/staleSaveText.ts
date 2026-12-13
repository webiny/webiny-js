import type { TextWithTime } from "~/admin/domain/TextWithTime.js";
import type { StaleCause } from "./abstractions.js";

export interface StaleSaveTextInput {
    cause: StaleCause;
    savedBy: string | null;
    savedOn: string | null;
    sourceLanguageLabel: string | null;
    editCount: number;
}

export interface StaleSaveText {
    title: string;
    description: TextWithTime;
}

// Decision 7; the singular sentence, the "This menu changed" variant and the fallbacks are placeholders.
const TITLE_WITH_EDITS = "Your changes weren't saved";
const TITLE_WITHOUT_EDITS = "This menu changed";
const NO_EDITS_ENDING = "Reload to see the current version, then try again.";
const SOMEONE = "Someone";
const THE_ORIGINAL = "the original";

const editsSentence = (cause: StaleCause, editCount: number): string => {
    if (editCount === 1) {
        return "Your 1 unsaved edit is listed below so you can redo it.";
    }
    if (cause === "publish") {
        return "Your unsaved edits are listed below so you can redo them.";
    }
    return `Your ${editCount} unsaved edits are listed below so you can redo them.`;
};

export const staleSaveText = (input: StaleSaveTextInput): StaleSaveText => {
    const { cause, editCount } = input;
    const hasEdits = editCount > 0;
    const title = hasEdits ? TITLE_WITH_EDITS : TITLE_WITHOUT_EDITS;
    const ending = (reload: string): string =>
        hasEdits ? `${reload}. ${editsSentence(cause, editCount)}` : NO_EDITS_ENDING;

    switch (cause) {
        case "sync": {
            const source = input.sourceLanguageLabel ?? THE_ORIGINAL;
            return {
                title,
                description: {
                    before: `Sync updated this menu with changes from ${source}. ${ending(
                        "Reload to get them"
                    )}`,
                    time: null,
                    after: ""
                }
            };
        }
        case "editor": {
            const savedBy = input.savedBy || SOMEONE;
            return {
                title,
                description: {
                    before: input.savedOn
                        ? `${savedBy} saved this menu `
                        : `${savedBy} saved this menu`,
                    time: input.savedOn,
                    after: `. ${ending("Reload to get their changes")}`
                }
            };
        }
        case "publish":
            return {
                title,
                description: {
                    before: `This menu was published or unpublished after you opened it. ${ending(
                        "Reload to get its current state"
                    )}`,
                    time: null,
                    after: ""
                }
            };
    }
};
