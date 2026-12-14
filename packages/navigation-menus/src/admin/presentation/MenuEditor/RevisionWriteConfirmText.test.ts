import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { RevisionWriteConfirmText } from "./RevisionWriteConfirmText.js";

describe("RevisionWriteConfirmText", () => {
    it("asks before publishing the latest revision, without a sync mode sentence", () => {
        const text = RevisionWriteConfirmText.publish(6);

        expect(text.title).toBe("Publish revision 6?");
        expect(text.body).toBe("The live menu is replaced with revision 6.");
        expect(text.confirmLabel).toBe("Publish");
    });

    it("names the published toast", () => {
        expect(RevisionWriteConfirmText.PUBLISHED).toBe("Menu published.");
    });

    it("names the toast of a published revision", () => {
        expect(RevisionWriteConfirmText.published(6)).toBe("Revision 6 published.");
    });

    it("adds the sync mode sentence to a rollback that switches to Draft", () => {
        const text = RevisionWriteConfirmText.rollback(5, true);

        expect(text.title).toBe("Roll back to revision 5?");
        expect(text.body).toBe(
            "The live menu is replaced with revision 5. Later revisions stay in the list. Its sync mode switches to Draft."
        );
        expect(text.confirmLabel).toBe("Roll back");
    });
});
