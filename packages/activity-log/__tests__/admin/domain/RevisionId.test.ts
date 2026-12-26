import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RevisionId } from "~/admin/domain/RevisionId.js";

describe("RevisionId", () => {
    it("reads the version from a revision id", () => {
        const revision = RevisionId.from("abc#0004");

        expect(revision.version).toBe(4);
        expect(revision.label()).toBe("Revision 4");
    });

    it("returns null rather than NaN for an unexpected shape", () => {
        // A caller rendering "v4" should show nothing rather than "vNaN".
        const unversioned = RevisionId.from("abc");
        const empty = RevisionId.from("");

        expect(unversioned.version).toBeNull();
        expect(empty.version).toBeNull();
    });

    it("is labelled by its raw id when it carries no version", () => {
        const revision = RevisionId.from("legacy-id");

        expect(revision.label()).toBe("legacy-id");
    });
});
