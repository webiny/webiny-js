import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import type { Route } from "@webiny/app-admin";
import { ContentEntryFormContent } from "@webiny/app-headless-cms/presentation/contentEntries/views/layout/index.js";
import { CmsEntryReviewBar } from "./CmsEntryReviewBar.js";
import { MODEL } from "~/testing/models.js";
import { NO_PUBLISHING_MODEL } from "~/testing/models.js";
import { SINGLETON_MODEL } from "~/testing/models.js";
import { renderEditorTree } from "~/testing/renderEditorTree.js";
import { BOUND_NO_REVIEW } from "~/testing/reviewStates.js";
import { REJECTED } from "~/testing/reviewStates.js";
import { APPROVED } from "~/testing/reviewStates.js";
import { IN_REVIEW } from "~/testing/reviewStates.js";
import { LOADING } from "~/testing/reviewStates.js";
import { NO_WORKFLOW } from "~/testing/reviewStates.js";

interface FakePrimaryAction {
    label: string;
    disabled?: boolean;
    onClick: () => void;
}

interface FakeBarProps {
    primaryAction?: FakePrimaryAction;
    reviewsRoute: Route<any>;
    fieldLabels?: Record<string, string>;
    contentTypeLabel?: string;
}

const mocks = vi.hoisted(() => {
    return { canEdit: true };
});

vi.mock("@webiny/app", async importOriginal => {
    const actual = await importOriginal<typeof import("@webiny/app")>();

    return {
        ...actual,
        useRoute: () => {
            return { setRouteParams: vi.fn() };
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

vi.mock("@webiny/app-workflows/review/editor/components/EditorReviewBar.js", async () => {
    const React = await import("react");

    return {
        EditorReviewBar: (props: FakeBarProps) => {
            const action = props.primaryAction;

            let actionButton: React.ReactElement | null = null;
            if (action) {
                actionButton = React.createElement(
                    "button",
                    {
                        "data-testid": "primary-action",
                        disabled: action.disabled ?? false,
                        onClick: action.onClick
                    },
                    action.label
                );
            }

            return React.createElement(
                "div",
                {
                    "data-testid": "editor-review-bar",
                    "data-reviews-path": props.reviewsRoute.path,
                    "data-field-labels": JSON.stringify(props.fieldLabels ?? null),
                    "data-content-type-label": props.contentTypeLabel
                },
                actionButton
            );
        }
    };
});

function renderContent(params: Parameters<typeof renderEditorTree>[0]) {
    return renderEditorTree({
        ...params,
        children: (
            <>
                <CmsEntryReviewBar />
                <ContentEntryFormContent>
                    <div data-testid="original" />
                </ContentEntryFormContent>
            </>
        )
    });
}

describe("CmsEntryReviewBar", () => {
    it("renders one bar above the original content of a loaded entry", async () => {
        renderContent({ reviewVm: BOUND_NO_REVIEW });

        const bars = await screen.findAllByTestId("editor-review-bar");
        const original = screen.getByTestId("original");

        expect(bars).toHaveLength(1);
        expect(bars[0].getAttribute("data-reviews-path")).toBe("/cms/content-reviews");
        const position = bars[0].compareDocumentPosition(original);
        expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("passes the model name to the bar as the content type label", async () => {
        renderContent({ reviewVm: BOUND_NO_REVIEW });

        const [bar] = await screen.findAllByTestId("editor-review-bar");
        expect(bar.getAttribute("data-content-type-label")).toBe("Article");
    });

    it("passes the model's field labels to the bar for Review details (RD5)", async () => {
        const model = {
            ...MODEL,
            fields: [
                { fieldId: "title", label: "Title" },
                { fieldId: "description", label: "Body" }
            ]
        } as unknown as typeof MODEL;
        renderContent({ formVm: { model }, reviewVm: BOUND_NO_REVIEW });

        const [bar] = await screen.findAllByTestId("editor-review-bar");
        expect(JSON.parse(bar.getAttribute("data-field-labels") ?? "null")).toEqual({
            title: "Title",
            description: "Body"
        });
    });

    it.each([
        ["loading", LOADING],
        ["in review", IN_REVIEW]
    ])("shows the bar while the status is %s", async (_name, reviewVm) => {
        renderContent({ reviewVm });

        expect(await screen.findAllByTestId("editor-review-bar")).toHaveLength(1);
    });

    it("passes a New revision primary action to the bar", async () => {
        mocks.canEdit = true;
        renderContent({ reviewVm: REJECTED });

        const action = await screen.findByTestId("primary-action");

        expect(action.textContent).toBe("New revision");
        expect(action.hasAttribute("disabled")).toBe(false);
    });

    it("passes a New revision primary action for an approved review", async () => {
        mocks.canEdit = true;
        renderContent({ reviewVm: APPROVED });

        const action = await screen.findByTestId("primary-action");

        expect(action.textContent).toBe("New revision");
        expect(action.hasAttribute("disabled")).toBe(false);
    });

    it("creates the revision from the primary action", async () => {
        mocks.canEdit = true;
        const view = renderContent({ reviewVm: REJECTED });

        fireEvent.click(await screen.findByTestId("primary-action"));

        await waitFor(() =>
            expect(view.revisions.createRevision).toHaveBeenCalledWith("entry-1#0001")
        );
    });

    it("disables the primary action while the review status is unknown", async () => {
        mocks.canEdit = true;
        renderContent({ reviewVm: LOADING });

        const action = await screen.findByTestId("primary-action");

        expect(action.hasAttribute("disabled")).toBe(true);
    });

    it("passes no primary action without edit permission", async () => {
        mocks.canEdit = false;
        renderContent({ reviewVm: REJECTED });

        await screen.findAllByTestId("editor-review-bar");
        expect(screen.queryByTestId("primary-action")).toBeNull();
    });

    it("passes no primary action for a model that cannot publish", async () => {
        mocks.canEdit = true;
        renderContent({ formVm: { model: NO_PUBLISHING_MODEL }, reviewVm: REJECTED });

        await screen.findAllByTestId("editor-review-bar");
        expect(screen.queryByTestId("primary-action")).toBeNull();
    });

    it("shows nothing when no workflow is bound", async () => {
        renderContent({ reviewVm: NO_WORKFLOW });

        await waitFor(() => expect(screen.queryByTestId("editor-review-bar")).toBeNull());
        expect(screen.getByTestId("original")).toBeTruthy();
    });

    it("shows nothing for a new entry", async () => {
        renderContent({ formVm: { entry: null, isNewEntry: true }, reviewVm: BOUND_NO_REVIEW });

        await waitFor(() => expect(screen.queryByTestId("editor-review-bar")).toBeNull());
        expect(screen.getByTestId("original")).toBeTruthy();
    });

    it("shows nothing for a singleton model", async () => {
        renderContent({ formVm: { model: SINGLETON_MODEL }, reviewVm: BOUND_NO_REVIEW });

        await waitFor(() => expect(screen.queryByTestId("editor-review-bar")).toBeNull());
        expect(screen.getByTestId("original")).toBeTruthy();
    });

    it("appears when the status becomes known", async () => {
        const view = renderContent({ reviewVm: NO_WORKFLOW });
        await waitFor(() => expect(screen.queryByTestId("editor-review-bar")).toBeNull());

        act(() => {
            view.setVm(BOUND_NO_REVIEW);
        });

        expect(await screen.findAllByTestId("editor-review-bar")).toHaveLength(1);
    });
});
