// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { WbStatus } from "@webiny/app-website-builder/constants.js";
import { createFakeVm } from "~/admin/testing/createFakeVm.js";
import type { FakeReviewKind } from "~/admin/testing/createFakeVm.js";
import { WbPageReviewContext } from "./WbPageReviewContext.js";
import { WbPageStatus } from "@webiny/app-website-builder/constants.js";
import type { ISelectedPage } from "./pageEditorDocument.js";

const NOT_LOADED = "Read-only until the review status loads.";
const PUBLISHED =
    "Read-only. The Website Builder only edits draft revisions. Create a new revision to make changes.";

interface ReasonCase {
    kind: FakeReviewKind;
    page: WbStatus;
    reason: string | null;
}

const CASES: ReasonCase[] = [
    { kind: "loading", page: "draft", reason: NOT_LOADED },
    { kind: "loading", page: "published", reason: NOT_LOADED },
    { kind: "loading", page: "unpublished", reason: NOT_LOADED },
    { kind: "failed", page: "draft", reason: NOT_LOADED },
    { kind: "failed", page: "published", reason: NOT_LOADED },
    { kind: "failed", page: "unpublished", reason: NOT_LOADED },
    { kind: "noWorkflow", page: "draft", reason: null },
    { kind: "noWorkflow", page: "published", reason: null },
    { kind: "noWorkflow", page: "unpublished", reason: null },
    { kind: "none", page: "draft", reason: null },
    { kind: "none", page: "published", reason: PUBLISHED },
    { kind: "none", page: "unpublished", reason: PUBLISHED },
    { kind: "inProgress", page: "draft", reason: null },
    { kind: "inProgress", page: "published", reason: PUBLISHED },
    { kind: "inProgress", page: "unpublished", reason: null },
    { kind: "approved", page: "draft", reason: null },
    { kind: "approved", page: "published", reason: PUBLISHED },
    { kind: "approved", page: "unpublished", reason: null },
    { kind: "rejected", page: "draft", reason: null },
    { kind: "rejected", page: "published", reason: PUBLISHED },
    { kind: "rejected", page: "unpublished", reason: null }
];

describe("WbPageReviewContext.readOnlyReason", () => {
    it.each(CASES)("$kind review on a $page page", ({ kind, page, reason }) => {
        const vm = createFakeVm(kind);

        expect(WbPageReviewContext.readOnlyReason(vm, page)).toBe(reason);
    });
});

const editor = (isReadOnly: boolean) => ({ getEditorOptions: () => ({ isReadOnly }) });
const page = (status: ISelectedPage["status"]): ISelectedPage => ({
    id: "page-1#0001",
    title: "Home",
    status,
    createdById: null
});

describe("WbPageReviewContext.of", () => {
    it("can request on an editable draft", () => {
        expect(WbPageReviewContext.of(editor(false), page(WbPageStatus.Draft), true)).toEqual({
            canRequest: true,
            isPublished: false,
            isUnpublished: false
        });
    });

    it("cannot request when the editor is read-only", () => {
        const context = WbPageReviewContext.of(editor(true), page(WbPageStatus.Draft), true);
        expect(context.canRequest).toBe(false);
    });

    it("cannot request without the permission to edit the page", () => {
        const context = WbPageReviewContext.of(editor(false), page(WbPageStatus.Draft), false);
        expect(context.canRequest).toBe(false);
    });

    it("marks a published and an unpublished page", () => {
        const published = WbPageReviewContext.of(editor(true), page(WbPageStatus.Published), true);
        const unpublished = WbPageReviewContext.of(
            editor(true),
            page(WbPageStatus.Unpublished),
            true
        );

        expect(published.isPublished).toBe(true);
        expect(published.isUnpublished).toBe(false);
        expect(unpublished.isPublished).toBe(false);
        expect(unpublished.isUnpublished).toBe(true);
    });
});
