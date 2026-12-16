import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { ListNodePreviewIssue } from "~/admin/domain/ListNodePreview.js";
import { PreviewFieldErrors } from "./PreviewFieldErrors.js";

const issue = (path: string, message: string, code = "invalidData"): ListNodePreviewIssue => ({
    path,
    code,
    message
});

describe("PreviewFieldErrors", () => {
    it("puts each data issue on its exact key and the title issue on Title", () => {
        const result = PreviewFieldErrors.of("news", [
            issue("nodes.news.data.where.AND.1.region", "Unknown field."),
            issue("nodes.news.data.sort.0", "This order is not sortable."),
            issue("nodes.news.data.limit", "Use 100 or less."),
            issue("nodes.news.title", "Title is required.", "titleRequired")
        ]);

        expect(result).toEqual({
            title: "Title is required.",
            data: {
                "where.AND.1.region": "Unknown field.",
                "sort.0": "This order is not sortable.",
                limit: "Use 100 or less."
            }
        });
    });

    it("leaves issues that map to no field out", () => {
        expect(
            PreviewFieldErrors.of("news", [
                issue("nodes.news.data", "The query is no longer valid.", "queryInvalid"),
                issue("type", "Not a list.", "notAList")
            ])
        ).toEqual({ title: null, data: {} });
    });

    it("keeps the first message of a key", () => {
        expect(
            PreviewFieldErrors.of("news", [
                issue("nodes.news.data.limit", "First."),
                issue("nodes.news.data.limit", "Second.")
            ]).data
        ).toEqual({ limit: "First." });
    });

    it("is empty without issues", () => {
        expect(PreviewFieldErrors.of("news", [])).toEqual({ title: null, data: {} });
    });
});
