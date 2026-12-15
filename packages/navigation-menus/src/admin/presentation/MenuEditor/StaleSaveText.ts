import type { TextWithTime } from "~/admin/domain/TextWithTime.js";
import type { StaleCause } from "./abstractions.js";

export interface StaleSaveTextInput {
    cause: StaleCause;
    savedBy: string | null;
    savedOn: string | null;
    sourceLanguageLabel: string | null;
    hasEdits: boolean;
}

/** The title and description of the dialog after a save found the menu changed. */
export class StaleSaveText {
    private static readonly TITLE_WITH_EDITS = "Your changes weren't saved";
    private static readonly TITLE_WITHOUT_EDITS = "This menu changed";
    private static readonly EDITS_ENDING =
        "Reload to see the current version. Your unsaved edits are listed below so you can redo them.";
    private static readonly NO_EDITS_ENDING = "Reload to see the current version, then try again.";
    private static readonly SOMEONE = "Someone";
    private static readonly THE_ORIGINAL = "the original";

    private constructor(
        public readonly title: string,
        public readonly description: TextWithTime
    ) {}

    public static from(input: StaleSaveTextInput): StaleSaveText {
        const { cause, hasEdits } = input;
        const title = hasEdits ? StaleSaveText.TITLE_WITH_EDITS : StaleSaveText.TITLE_WITHOUT_EDITS;
        const ending = hasEdits ? StaleSaveText.EDITS_ENDING : StaleSaveText.NO_EDITS_ENDING;

        switch (cause) {
            case "sync": {
                const source = input.sourceLanguageLabel ?? StaleSaveText.THE_ORIGINAL;
                return new StaleSaveText(title, {
                    before: `Sync updated this menu with changes from ${source}. ${ending}`,
                    time: null,
                    after: ""
                });
            }
            case "editor": {
                const savedBy = input.savedBy || StaleSaveText.SOMEONE;
                let before = `${savedBy} saved this menu`;
                if (input.savedOn) {
                    before = `${before} `;
                }
                return new StaleSaveText(title, {
                    before,
                    time: input.savedOn,
                    after: `. ${ending}`
                });
            }
            case "publish":
                return new StaleSaveText(title, {
                    before: `This menu was published or unpublished after you opened it. ${ending}`,
                    time: null,
                    after: ""
                });
        }
    }
}
