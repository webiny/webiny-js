import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { QueryInvalidInput } from "./QueryInvalidState.js";
import { QueryInvalidState } from "./QueryInvalidState.js";

const CHILDREN_TEXT =
    "The last build skipped it, so the live menu shows none of its pages. The whole node is hidden on the website until you fix the field marked below.";
const INLINE_TEXT =
    "The last build skipped it, so its pages are missing from the live menu. The nodes around it are not affected. Fix the field marked below.";

const input = (extra: Partial<QueryInvalidInput> = {}): QueryInvalidInput => ({
    buildIssues: [{ code: "queryInvalid", reason: "invalidData", field: "limit" }],
    preview: { hasDataIssue: true, hasQueryError: false },
    publishedIsLatest: false,
    dataUnchanged: false,
    placement: "children",
    itemNoun: "pages",
    previewAvailable: true,
    ...extra
});

describe("QueryInvalidState", () => {
    it("names the placement's effect, with the item noun", () => {
        expect(QueryInvalidState.of(input())).toEqual({
            confirmed: true,
            tag: "Rule invalid",
            alertTitle: "This rule is no longer valid",
            alertText: CHILDREN_TEXT
        });
        expect(QueryInvalidState.of(input({ placement: "inline" }))?.alertText).toBe(INLINE_TEXT);
        expect(
            QueryInvalidState.of(input({ placement: "inline", itemNoun: "entries" }))?.alertText
        ).toBe(
            "The last build skipped it, so its entries are missing from the live menu. The nodes around it are not affected. Fix the field marked below."
        );
    });

    it("is shown with a preview data issue or a query error", () => {
        expect(QueryInvalidState.of(input())).not.toBeNull();
        expect(
            QueryInvalidState.of(input({ preview: { hasDataIssue: false, hasQueryError: true } }))
        ).not.toBeNull();
    });

    it("is hidden once the preview is clean", () => {
        expect(
            QueryInvalidState.of(
                input({
                    preview: { hasDataIssue: false, hasQueryError: false },
                    publishedIsLatest: true,
                    dataUnchanged: true
                })
            )
        ).toBeNull();
    });

    it("needs the build's queryInvalid issue", () => {
        expect(QueryInvalidState.of(input({ buildIssues: [] }))).toBeNull();
        expect(
            QueryInvalidState.of(input({ buildIssues: [{ code: "noUrl", count: 2 }] }))
        ).toBeNull();
    });

    it("without a preview, only while the published revision is the latest and data is unchanged", () => {
        const noPreview = input({ preview: null });
        expect(
            QueryInvalidState.of({ ...noPreview, publishedIsLatest: true, dataUnchanged: true })
        ).not.toBeNull();
        // An unpublished draft or a fix in progress is unconfirmed, never the full state.
        expect(
            QueryInvalidState.of({ ...noPreview, publishedIsLatest: false, dataUnchanged: true })
                ?.confirmed
        ).toBe(false);
        expect(
            QueryInvalidState.of({ ...noPreview, publishedIsLatest: true, dataUnchanged: false })
                ?.confirmed
        ).toBe(false);
    });

    describe("unconfirmed (no preview, not the unchanged published latest)", () => {
        const SOFT = {
            confirmed: false,
            tag: "Check rule",
            alertTitle: "This rule may no longer be valid",
            alertText:
                "The last build skipped this node because its rule stopped working. Your changes may have fixed it."
        };

        it("shows the softer notice for a draft", () => {
            const base = input({ preview: null, publishedIsLatest: false, dataUnchanged: true });
            expect(QueryInvalidState.of(base)).toEqual(SOFT);
        });

        it("shows the softer notice for an edited node", () => {
            const base = input({ preview: null, publishedIsLatest: true, dataUnchanged: false });
            expect(QueryInvalidState.of(base)).toEqual(SOFT);
        });

        it("is hidden without a build issue or without a preview to load", () => {
            expect(QueryInvalidState.of(input({ preview: null, buildIssues: [] }))).toBeNull();
            expect(
                QueryInvalidState.of(input({ preview: null, previewAvailable: false }))
            ).toBeNull();
        });

        it("is confirmed for the unchanged published latest", () => {
            const base = input({ preview: null, publishedIsLatest: true, dataUnchanged: true });
            expect(QueryInvalidState.of(base)?.confirmed).toBe(true);
        });
    });
});
