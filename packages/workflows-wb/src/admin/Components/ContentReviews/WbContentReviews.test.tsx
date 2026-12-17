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
import { Container } from "@webiny/di";
import { DiContainerProvider } from "@webiny/app";
import type { IReviewContentAdapter } from "@webiny/workflows/admin/review/content/IReviewContentAdapter.js";
import type { IReviewContentTypesSource } from "@webiny/workflows/admin/review/presentation/reviewList/IReviewContentTypesSource.js";
import type { IReviewRowProvider } from "@webiny/workflows/admin/review/presentation/reviewList/abstractions.js";
import { WbReviewContentAdapter } from "~/admin/features/gateway/WbReviewContentAdapter/abstractions.js";
import { WbReviewRowProvider } from "~/admin/features/gateway/WbReviewRowProvider/abstractions.js";
import { Routes } from "~/admin/routes.js";
import { WbContentReviews } from "./WbContentReviews.js";

interface RouteStubProps {
    route: { name: string };
    app: string;
    showContentType: boolean;
    contentTypes: IReviewContentTypesSource;
    breadcrumbName: string;
}

interface MenuStubProps {
    name: string;
    route: { name: string };
    parent?: string;
}

vi.mock(
    "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsRoute.js",
    async () => {
        const React = await import("react");
        return {
            ReviewContentReviewsRoute: (props: RouteStubProps) => {
                return React.createElement("div", {
                    "data-testid": "route",
                    "data-route": props.route.name,
                    "data-app": props.app,
                    "data-namespaces": props.contentTypes.vm.namespaces.join(","),
                    "data-show-content-type": String(props.showContentType),
                    "data-loading": String(props.contentTypes.vm.loading),
                    "data-options": JSON.stringify(props.contentTypes.vm.options),
                    "data-breadcrumb": props.breadcrumbName
                });
            }
        };
    }
);

vi.mock(
    "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsMenu.js",
    async () => {
        const React = await import("react");
        return {
            ReviewContentReviewsMenu: (props: MenuStubProps) => {
                return React.createElement("div", {
                    "data-testid": "menu",
                    "data-name": props.name,
                    "data-route": props.route.name,
                    "data-parent": props.parent ?? ""
                });
            }
        };
    }
);

describe("WbContentReviews", () => {
    afterEach(() => {
        cleanup();
    });

    it("mounts the shared route and menu for the wb app and no content type", () => {
        const container = new Container();
        const rowProvider: IReviewRowProvider = { getBinding: () => null };
        container.registerInstance(WbReviewContentAdapter, {} as unknown as IReviewContentAdapter);
        container.registerInstance(WbReviewRowProvider, rowProvider);

        render(
            <DiContainerProvider container={container}>
                <WbContentReviews />
            </DiContainerProvider>
        );

        const route = screen.getByTestId("route");
        expect(route.getAttribute("data-route")).toBe(Routes.Pages.WorkflowStateList.name);
        expect(route.getAttribute("data-app")).toBe("wb");
        expect(route.getAttribute("data-namespaces")).toBe("wb.page");
        expect(route.getAttribute("data-show-content-type")).toBe("false");
        expect(route.getAttribute("data-loading")).toBe("false");
        expect(route.getAttribute("data-options")).toBe("[]");
        expect(route.getAttribute("data-breadcrumb")).toBe("wb.content-reviews");

        const menu = screen.getByTestId("menu");
        expect(menu.getAttribute("data-name")).toBe("workflows.wb.contentReviews");
        expect(menu.getAttribute("data-parent")).toBe("wb");
        expect(menu.getAttribute("data-route")).toBe(Routes.Pages.WorkflowStateList.name);
    });
});
