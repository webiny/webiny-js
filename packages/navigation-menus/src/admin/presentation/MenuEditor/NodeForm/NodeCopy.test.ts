import { describe, expect, it } from "vitest";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { OriginalTitles } from "../CopyEditor/OriginalTitles.js";
import type { FlaggedPositionVm } from "../CopyEditor/abstractions.js";
import { NodeCopy } from "./NodeCopy.js";
import type { NodeCopyInput } from "./NodeCopyVm.js";

const node = (extra: Partial<EditorNode> = {}): EditorNode => ({
    id: "n1",
    type: "link",
    title: "Hallo",
    data: {},
    extensions: {},
    children: [],
    sourceNodeId: "s1",
    ...extra
});

const originals = (title: string): OriginalTitles =>
    OriginalTitles.from([
        { id: "s1", type: "link", title, data: {}, extensions: {}, children: [] }
    ]);

const input = (
    extra: Partial<NodeCopyInput> = {},
    issues: MenuNodeIssue[] = [],
    position: FlaggedPositionVm | null = null
): NodeCopyInput => ({
    node: node(),
    editable: true,
    readOnlyReason: null,
    originalTitles: originals("Hello"),
    sourceLanguageLabel: "English",
    languageLabel: "German",
    typeLabel: type => (type === "link" ? "Link" : type),
    issues,
    flaggedPosition: position,
    pickText: null,
    ...extra
});

const vmOf = (
    extra: Partial<NodeCopyInput> = {},
    issues: MenuNodeIssue[] = [],
    position: FlaggedPositionVm | null = null
) => NodeCopy.from(input(extra, issues, position)).toVm();

describe("NodeCopy", () => {
    it("shows the original's title for a source-linked node", () => {
        const vm = vmOf();

        expect(vm.originalTitleLabel).toBe("Original title (English)");
        expect(vm.originalTitle).toBe("Hello");
        expect(vm.originalUsesTypeTitle).toBeNull();
    });

    it("says the type's title is used when the original has none", () => {
        const vm = vmOf({ originalTitles: originals("") });

        expect(vm.originalTitle).toBeNull();
        expect(vm.originalUsesTypeTitle).toBe("Uses the Link title");
    });

    it("shows no original for a copy-only node", () => {
        const vm = vmOf({ node: node({ sourceNodeId: undefined }) });

        expect(vm.originalTitle).toBeNull();
        expect(vm.originalUsesTypeTitle).toBeNull();
    });

    it("shows no original when the titles are empty", () => {
        const vm = vmOf({ originalTitles: OriginalTitles.empty() });

        expect(vm.originalTitle).toBeNull();
        expect(vm.originalUsesTypeTitle).toBeNull();
    });

    it("tells what the source title was before the last sync", () => {
        const vm = vmOf({ node: node({ sourceTitleBefore: "Old" }) });

        expect(vm.wasText).toBe('English changed in the last sync (was "Old").');
        expect(vmOf().wasText).toBeNull();
    });

    it("offers the marks only when the flags apply", () => {
        expect(vmOf().canMarkTranslated).toBe(false);
        expect(vmOf().canMarkReviewed).toBe(false);
        expect(vmOf({ node: node({ needsTranslation: true }) }).canMarkTranslated).toBe(true);
        expect(vmOf({ node: node({ changedBySync: true }) }).canMarkReviewed).toBe(true);
        expect(vmOf({ node: node({ movedBySync: true }) }).canMarkReviewed).toBe(true);
    });

    it("disables the marks when the editor is not editable", () => {
        expect(vmOf().marksDisabled).toBe(false);
        expect(vmOf({ editable: false }).marksDisabled).toBe(true);
    });

    it("passes the read-only reason on", () => {
        expect(vmOf().readOnlyReason).toBeNull();
        expect(vmOf({ editable: false, readOnlyReason: "No permission." }).readOnlyReason).toBe(
            "No permission."
        );
    });

    it("words the flagged position", () => {
        expect(vmOf({}, [], { index: 2, total: 5 }).flaggedText).toBe("Node 2 of 5 flagged");
        expect(vmOf({}, [], { index: null, total: 5 }).flaggedText).toBe("5 flagged");
        expect(vmOf({}, [], null).flaggedText).toBe("");
    });

    it("hides the walk when no node is flagged", () => {
        expect(vmOf({}, [], { index: null, total: 0 }).flaggedText).toBe("");
    });

    it("turns a node that is not live into a warning", () => {
        const vm = vmOf({}, [{ code: "notLive" }]);

        expect(vm.problem).toEqual({
            variant: "warning",
            text: "The target of this node is unpublished or deleted. Pick another one.",
            actionText: null
        });
    });

    it("offers the registration's pick text as the not-live action", () => {
        const vm = vmOf({ pickText: "Pick a page" }, [{ code: "notLive" }]);

        expect(vm.problem?.actionText).toBe("Pick a page");
    });

    it("offers no action while the editor does not accept edits", () => {
        const vm = vmOf({ pickText: "Pick a page", editable: false }, [{ code: "notLive" }]);

        expect(vm.problem?.actionText).toBeNull();
    });

    it("offers no action on a missing translation", () => {
        const vm = vmOf({ pickText: "Pick a page" }, [{ code: "missingTranslation" }]);

        expect(vm.problem?.actionText).toBeNull();
    });

    it("turns a missing translation into an info", () => {
        const vm = vmOf({}, [{ code: "missingTranslation" }]);

        expect(vm.problem).toEqual({
            variant: "info",
            text: "There is no German version of this target yet. It links to the English one until there is.",
            actionText: null
        });
    });

    it("has no problem for other issues", () => {
        expect(vmOf({}, [{ code: "urlNotBuilt" }]).problem).toBeNull();
    });

    it("locks the non-translatable fields only for a source-linked node", () => {
        expect(vmOf().lockNonTranslatable).toBe(true);
        expect(vmOf({ node: node({ sourceNodeId: undefined }) }).lockNonTranslatable).toBe(false);
    });
});
