import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { RevisionIssuesPointer } from "./RevisionIssuesPointer.js";

describe("RevisionIssuesPointer", () => {
    it("puts the server message before the pointer of a publish", () => {
        const pointer = RevisionIssuesPointer.create("Validation failed.", "publish", 6);

        expect(pointer.message).toBe(
            "Validation failed. Revision 6 has errors, so it can't be published. Open it to see them."
        );
        expect(pointer.actionLabel).toBe("Open revision 6");
    });

    it("says rolled back to for a rollback", () => {
        const pointer = RevisionIssuesPointer.create("Validation failed.", "rollback", 4);

        expect(pointer.message).toBe(
            "Validation failed. Revision 4 has errors, so it can't be rolled back to. Open it to see them."
        );
        expect(pointer.actionLabel).toBe("Open revision 4");
    });

    it("shows only the pointer without a server message", () => {
        const pointer = RevisionIssuesPointer.create("", "publish", 6);

        expect(pointer.message).toBe(
            "Revision 6 has errors, so it can't be published. Open it to see them."
        );
    });

    it("shows only the pointer for a blank server message", () => {
        const pointer = RevisionIssuesPointer.create("  ", "rollback", 4);

        expect(pointer.message).toBe(
            "Revision 4 has errors, so it can't be rolled back to. Open it to see them."
        );
    });
});
