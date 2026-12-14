// @vitest-environment jsdom
import React from "react";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { CmsEntryReviewNewRevisionButton } from "./CmsEntryReviewNewRevisionButton.js";
import { NO_PUBLISHING_MODEL } from "~/admin/testing/models.js";
import { createEntry } from "~/admin/testing/createEntry.js";
import { renderEditorTree } from "~/admin/testing/renderEditorTree.js";
import { APPROVED } from "~/admin/testing/reviewStates.js";
import { BOUND_NO_REVIEW } from "~/admin/testing/reviewStates.js";
import { IN_REVIEW } from "~/admin/testing/reviewStates.js";
import { NO_WORKFLOW } from "~/admin/testing/reviewStates.js";
import { REJECTED } from "~/admin/testing/reviewStates.js";

const mocks = vi.hoisted(() => {
    return { canEdit: true, setRouteParams: vi.fn() };
});

vi.mock("@webiny/app", async importOriginal => {
    const actual = await importOriginal<typeof import("@webiny/app")>();

    return {
        ...actual,
        useRoute: () => {
            return { setRouteParams: mocks.setRouteParams };
        }
    };
});

vi.mock("@webiny/app-headless-cms/admin/hooks/usePermission.js", () => {
    return {
        usePermission: () => {
            return { canEdit: () => mocks.canEdit, canPublish: () => true };
        }
    };
});

const LOCKED = { canSave: false, canPublish: false, canCreateNewRevision: false };

const REJECTED_REVIEW = { ...REJECTED, reviewKind: "rejected" as const };
const APPROVED_REVIEW = { ...APPROVED, reviewKind: "approved" as const };
const OVERRIDDEN_REVIEW = { ...APPROVED, reviewKind: "overridden" as const };
const IN_PROGRESS_REVIEW = { ...IN_REVIEW, reviewKind: "inProgress" as const };
const NO_REVIEW = { ...BOUND_NO_REVIEW, reviewKind: "none" as const };

function renderButton(params: Parameters<typeof renderEditorTree>[0]) {
    return renderEditorTree({ ...params, children: <CmsEntryReviewNewRevisionButton /> });
}

describe("CmsEntryReviewNewRevisionButton", () => {
    beforeEach(() => {
        mocks.canEdit = true;
        mocks.setRouteParams.mockReset();
    });

    it("is registered as the workflowNewRevision header action", async () => {
        renderButton({ reviewVm: NO_WORKFLOW });

        const names = await screen.findByTestId("button-action-names");

        expect(names.textContent).toContain("workflowNewRevision");
    });

    it.each([
        ["approved", APPROVED_REVIEW],
        ["force published", OVERRIDDEN_REVIEW],
        ["rejected", REJECTED_REVIEW]
    ])("shows a primary New revision for a %s review", async (_name, reviewVm) => {
        renderButton({ formVm: LOCKED, reviewVm });

        const button = await screen.findByRole("button", { name: "New revision" });

        expect(button.hasAttribute("disabled")).toBe(false);
    });

    it.each([
        ["a review in progress", IN_PROGRESS_REVIEW],
        ["no review", NO_REVIEW],
        ["no workflow", NO_WORKFLOW]
    ])("renders nothing for %s", async (_name, reviewVm) => {
        renderButton({ formVm: LOCKED, reviewVm });

        await screen.findByTestId("button-actions");
        await waitFor(() =>
            expect(screen.queryByRole("button", { name: "New revision" })).toBeNull()
        );
    });

    it("renders nothing while the base New Revision button shows", async () => {
        renderButton({ formVm: { canCreateNewRevision: true }, reviewVm: APPROVED_REVIEW });

        await screen.findByTestId("button-actions");
        await waitFor(() =>
            expect(screen.queryByRole("button", { name: "New revision" })).toBeNull()
        );
    });

    it("renders nothing without edit permission", async () => {
        mocks.canEdit = false;
        renderButton({ formVm: LOCKED, reviewVm: REJECTED_REVIEW });

        await screen.findByTestId("button-actions");
        await waitFor(() =>
            expect(screen.queryByRole("button", { name: "New revision" })).toBeNull()
        );
    });

    it("renders nothing for a model that cannot publish", async () => {
        renderButton({
            formVm: { ...LOCKED, model: NO_PUBLISHING_MODEL },
            reviewVm: REJECTED_REVIEW
        });

        await screen.findByTestId("button-actions");
        await waitFor(() =>
            expect(screen.queryByRole("button", { name: "New revision" })).toBeNull()
        );
    });

    it("creates the revision and moves the route to it", async () => {
        const view = renderButton({ formVm: LOCKED, reviewVm: REJECTED_REVIEW });
        const created = createEntry();
        created.id = "entry-1#0002";
        vi.mocked(view.revisions.createRevision).mockResolvedValue(created);

        fireEvent.click(await screen.findByRole("button", { name: "New revision" }));

        await waitFor(() => expect(mocks.setRouteParams).toHaveBeenCalledTimes(1));
        expect(view.revisions.createRevision).toHaveBeenCalledWith("entry-1#0001");
    });
});
