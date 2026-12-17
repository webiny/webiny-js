// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { PagesList } from "./PagesList.js";

interface ChildrenProps {
    children: React.ReactNode;
}

vi.mock("@webiny/app-website-builder", async () => {
    const React = await import("react");
    const Config = ({ children }: ChildrenProps) => {
        return React.createElement("div", { "data-testid": "page-list-config" }, children);
    };
    return {
        PageListConfig: Object.assign(Config, { Browser: { Sidebar: { Footer: () => null } } })
    };
});

vi.mock("./PageListReviewGatedActions.js", async () => {
    const React = await import("react");
    return {
        PageListReviewGatedActions: () =>
            React.createElement("div", { "data-testid": "review-gated-actions" })
    };
});

vi.mock("./PageListReviewMoveAction.js", async () => {
    const React = await import("react");
    return {
        PageListReviewMoveAction: () =>
            React.createElement("div", { "data-testid": "review-move-action" })
    };
});

vi.mock("./PageListReviewBulkPublishAction.js", async () => {
    const React = await import("react");
    return {
        PageListReviewBulkPublishAction: () =>
            React.createElement("div", { "data-testid": "review-bulk-publish-action" })
    };
});

vi.mock("~/admin/Components/ContentReviews/WbContentReviewsSidebarItem.js", async () => {
    const React = await import("react");
    return {
        WbContentReviewsSidebarItem: () =>
            React.createElement("div", { "data-testid": "wb-content-reviews-sidebar" })
    };
});

describe("PagesList", () => {
    afterEach(() => {
        cleanup();
    });

    it("mounts the Content Reviews sidebar item next to the review-gated row actions", () => {
        render(<PagesList />);

        expect(screen.getByTestId("wb-content-reviews-sidebar")).toBeTruthy();
        expect(screen.getByTestId("review-gated-actions")).toBeTruthy();
        expect(screen.getByTestId("review-move-action")).toBeTruthy();
        expect(screen.getByTestId("review-bulk-publish-action")).toBeTruthy();
    });
});
