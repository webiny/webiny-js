import { describe, it, expect } from "vitest";
import type { QueryInvalidInput } from "./queryInvalidState.js";
import { queryInvalidState } from "./queryInvalidState.js";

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
    ...extra
});

describe("queryInvalidState", () => {
    it("names the placement's effect, with the item noun", () => {
        expect(queryInvalidState(input())).toEqual({
            tag: "Query invalid",
            alertTitle: "This rule is no longer valid",
            alertText: CHILDREN_TEXT
        });
        expect(queryInvalidState(input({ placement: "inline" }))?.alertText).toBe(INLINE_TEXT);
        expect(
            queryInvalidState(input({ placement: "inline", itemNoun: "entries" }))?.alertText
        ).toBe(
            "The last build skipped it, so its entries are missing from the live menu. The nodes around it are not affected. Fix the field marked below."
        );
    });

    it("is shown with a preview data issue or a query error", () => {
        expect(queryInvalidState(input())).not.toBeNull();
        expect(
            queryInvalidState(input({ preview: { hasDataIssue: false, hasQueryError: true } }))
        ).not.toBeNull();
    });

    it("is hidden once the preview is clean", () => {
        expect(
            queryInvalidState(
                input({
                    preview: { hasDataIssue: false, hasQueryError: false },
                    publishedIsLatest: true,
                    dataUnchanged: true
                })
            )
        ).toBeNull();
    });

    it("needs the build's queryInvalid issue", () => {
        expect(queryInvalidState(input({ buildIssues: [] }))).toBeNull();
        expect(queryInvalidState(input({ buildIssues: [{ code: "noUrl", count: 2 }] }))).toBeNull();
    });

    it("without a preview, only while the published revision is the latest and data is unchanged", () => {
        const noPreview = input({ preview: null });
        expect(
            queryInvalidState({ ...noPreview, publishedIsLatest: true, dataUnchanged: true })
        ).not.toBeNull();
        // A fixed unpublished draft.
        expect(
            queryInvalidState({ ...noPreview, publishedIsLatest: false, dataUnchanged: true })
        ).toBeNull();
        // A fix in progress.
        expect(
            queryInvalidState({ ...noPreview, publishedIsLatest: true, dataUnchanged: false })
        ).toBeNull();
    });
});
