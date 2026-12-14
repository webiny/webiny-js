import type { TextWithTime } from "~/admin/domain/TextWithTime.js";
import type { StaleCause } from "./abstractions.js";

export interface StaleSaveTextInput {
    cause: StaleCause;
    savedBy: string | null;
    savedOn: string | null;
    sourceLanguageLabel: string | null;
    hasEdits: boolean;
}

export interface StaleSaveText {
    title: string;
    description: TextWithTime;
}

// Decision 7; the singular sentence, the "This menu changed" variant and the fallbacks are placeholders.
const TITLE_WITH_EDITS = "Your changes weren't saved";
const TITLE_WITHOUT_EDITS = "This menu changed";
const EDITS_ENDING =
    "Reload to see the current version. Your unsaved edits are listed below so you can redo them.";
const NO_EDITS_ENDING = "Reload to see the current version, then try again.";
const SOMEONE = "Someone";
const THE_ORIGINAL = "the original";

export const staleSaveText = (input: StaleSaveTextInput): StaleSaveText => {
    const { cause, hasEdits } = input;
    const title = hasEdits ? TITLE_WITH_EDITS : TITLE_WITHOUT_EDITS;
    const ending = hasEdits ? EDITS_ENDING : NO_EDITS_ENDING;

    switch (cause) {
        case "sync": {
            const source = input.sourceLanguageLabel ?? THE_ORIGINAL;
            return {
                title,
                description: {
                    before: `Sync updated this menu with changes from ${source}. ${ending}`,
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
                    after: `. ${ending}`
                }
            };
        }
        case "publish":
            return {
                title,
                description: {
                    before: `This menu was published or unpublished after you opened it. ${ending}`,
                    time: null,
                    after: ""
                }
            };
    }
};
