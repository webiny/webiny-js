import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ChangeDescription } from "~/admin/domain/ChangeDescription.js";

describe("ChangeDescription", () => {
    it("uses the captured label for a top-level field and has no ancestors", () => {
        const described = ChangeDescription.of({ path: "title", label: "Headline" });

        expect(described.label).toBe("Headline");
        expect(described.ancestors).toEqual([]);
        expect(described.text()).toBe("Headline");
    });

    it("names the containing fields for a nested path", () => {
        const described = ChangeDescription.of({ path: "author.address.city", label: "City" });

        expect(described.ancestors).toEqual(["Author", "Address"]);
        expect(described.text()).toBe("Author › Address › City");
    });

    it("reads a deep path through an identified block", () => {
        // The raw path is `sections#a1b2c3d4e5f6.blocks[2].title`, which is precise and unreadable.
        const described = ChangeDescription.of({
            path: "sections#a1b2c3d4e5f6.blocks[2].title",
            label: "Title"
        });

        expect(described.ancestors).toEqual(["Sections", "Blocks"]);
        expect(described.position).toBe(3);
        expect(described.text()).toBe("Sections › Blocks › Title");
    });

    it("reports a one-based position, because readers do not count from zero", () => {
        const described = ChangeDescription.of({ path: "tags[0]", label: "Tags" });

        expect(described.position).toBe(1);
    });

    it("gives no position for an id-keyed block", () => {
        // A stable id says which block changed, not where it sits, and it may have moved since.
        const described = ChangeDescription.of({
            path: "sections#a1b2c3d4e5f6",
            label: "Sections",
            operation: "added"
        });

        expect(described.position).toBeNull();
        expect(described.operation).toBe("added");
    });

    it("has no operation for an ordinary edit", () => {
        const described = ChangeDescription.of({ path: "title", label: "Title" });

        expect(described.operation).toBeNull();
        expect(described.isStructural()).toBe(false);
    });

    it("keeps the container as an ancestor when the path ends at a list item", () => {
        const described = ChangeDescription.of({
            path: "sections#a1b2c3d4e5f6",
            label: "Sections",
            operation: "removed"
        });

        expect(described.ancestors).toEqual(["Sections"]);
    });

    it("keeps the container when the path ends at a positional item", () => {
        const described = ChangeDescription.of({ path: "sections[1]", label: "Sections" });

        expect(described.ancestors).toEqual(["Sections"]);
        expect(described.position).toBe(2);
    });

    it("surfaces the innermost position when a path has several", () => {
        const described = ChangeDescription.of({ path: "a[1].b[4].c", label: "C" });

        expect(described.position).toBe(5);
    });

    it("falls back to the field id when the captured label is empty", () => {
        // Better than rendering a blank row.
        const described = ChangeDescription.of({ path: "author.heroHeadline", label: "" });

        expect(described.label).toBe("Hero headline");
    });

    it("describes the rolled-up entry as the parent it points at", () => {
        // Past the cap, the changeset collapses to a common parent with no leaf of its own.
        const described = ChangeDescription.of({ path: "author", label: "Author" });

        expect(described.label).toBe("Author");
        expect(described.ancestors).toEqual([]);
        expect(described.text()).toBe("Author");
    });

    it("describes the target root, which is what a full roll-up collapses to", () => {
        const described = ChangeDescription.of({ path: "", label: "" });

        expect(described.ancestors).toEqual([]);
        expect(described.text()).toBe("");
    });

    it("describes a changeset in its own order", () => {
        const described = ChangeDescription.ofAll([
            { path: "title", label: "Title" },
            { path: "author.city", label: "City" }
        ]);
        const texts = described.map(change => change.text());

        expect(texts).toEqual(["Title", "Author › City"]);
    });
});
