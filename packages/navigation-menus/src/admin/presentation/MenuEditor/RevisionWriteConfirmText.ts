import { SYNC_MODE_DRAFT_SENTENCE } from "./modeSwitchText.js";

const COPIES_STAY_PUBLISHED_SENTENCE = "Its language copies stay published.";

/**
 * The confirm of an unpublish or a rollback (Decision 17). A copy that switches to Draft gets the
 * sync mode sentence in the same dialog.
 */
export class RevisionWriteConfirmText {
    private constructor(
        readonly title: string,
        readonly body: string,
        readonly confirmLabel: string
    ) {}

    static unpublish(
        menuTitle: string,
        switchesToDraft: boolean,
        hasLanguageCopies: boolean
    ): RevisionWriteConfirmText {
        let text = "The menu is removed from the website.";
        if (hasLanguageCopies) {
            text = `${text} ${COPIES_STAY_PUBLISHED_SENTENCE}`;
        }
        const body = RevisionWriteConfirmText.body(text, switchesToDraft);
        return new RevisionWriteConfirmText(`Unpublish ${menuTitle}?`, body, "Unpublish");
    }

    static rollback(version: number, switchesToDraft: boolean): RevisionWriteConfirmText {
        const body = RevisionWriteConfirmText.body(
            `The live menu is replaced with revision ${version}. Later revisions stay in the list.`,
            switchesToDraft
        );
        return new RevisionWriteConfirmText(`Roll back to revision ${version}?`, body, "Roll back");
    }

    private static body(text: string, switchesToDraft: boolean): string {
        if (!switchesToDraft) {
            return text;
        }
        return `${text} ${SYNC_MODE_DRAFT_SENTENCE}`;
    }
}
