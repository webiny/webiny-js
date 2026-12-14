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
import { RouterWithConfig } from "@webiny/app/config/RouterConfig.js";
import { useRouterConfig } from "@webiny/app/config/RouterConfig.js";
import { AdminConfigPlugin } from "@webiny/app-admin/config/AdminConfig.js";
import { AdminWithConfig } from "@webiny/app-admin/config/AdminConfig.js";
import { useAdminConfig } from "@webiny/app-admin/config/AdminConfig.js";
import { CompositionProvider } from "@webiny/react-composition";
import type { IReviewContentAdapter } from "@webiny/workflows/admin/review/content/IReviewContentAdapter.js";
import type { IReviewRowProvider } from "@webiny/workflows/admin/review/presentation/reviewList/abstractions.js";
import { WbReviewContentAdapter } from "~/admin/features/gateway/WbReviewContentAdapter/abstractions.js";
import { WbReviewRowProvider } from "~/admin/features/gateway/WbReviewRowProvider/abstractions.js";
import { WbContentReviews } from "./WbContentReviews.js";

interface RouteStub {
    path: string;
}

interface RouteParamsStub {
    scope: string;
    state: string;
}

// The router is not under test (only `getLink` is read).
vi.mock("@webiny/app-admin", async importOriginal => {
    const actual = await importOriginal<typeof import("@webiny/app-admin")>();
    return {
        ...actual,
        useRouter: () => {
            return {
                getLink: (route: RouteStub, params?: RouteParamsStub) => {
                    if (params) {
                        return `${route.path}?scope=${params.scope}&state=${params.state}`;
                    }
                    return route.path;
                }
            };
        }
    };
});

const Probe = () => {
    const adminConfig = useAdminConfig();
    const routerConfig = useRouterConfig();

    const menus = adminConfig.menus.map(menu => `${menu.name}:${menu.parent ?? ""}`);
    const widgets = adminConfig.widgets.map(widget => `${widget.name}:${widget.column}`);
    const routes = routerConfig.routes.map(item => item.route.name);

    return (
        <div
            data-testid="probe"
            data-menus={menus.join(",")}
            data-widgets={widgets.join(",")}
            data-routes={routes.join(",")}
        />
    );
};

describe("WbContentReviews under the real admin and router configs", () => {
    afterEach(() => {
        cleanup();
    });

    it("registers the route and the menu item, and no widget: the dashboard widgets are shared (D1)", async () => {
        const container = new Container();
        container.registerInstance(WbReviewContentAdapter, {} as unknown as IReviewContentAdapter);
        container.registerInstance(WbReviewRowProvider, {
            getBinding: () => null
        } as IReviewRowProvider);

        render(
            <DiContainerProvider container={container}>
                <CompositionProvider>
                    {/* Mirrors App.tsx: the config declarations and the admin plugin come before the router, which renders its children only after its first config flush. */}
                    <WbContentReviews />
                    <AdminWithConfig>
                        {AdminConfigPlugin}
                        <RouterWithConfig>
                            <Probe />
                        </RouterWithConfig>
                    </AdminWithConfig>
                </CompositionProvider>
            </DiContainerProvider>
        );

        const probe = await screen.findByTestId("probe");
        await vi.waitFor(() => {
            expect(probe.getAttribute("data-routes")).toBe(
                "WebsiteBuilder/Pages/WorkflowStateList"
            );
        });
        expect(probe.getAttribute("data-menus")).toBe("workflows.wb.contentReviews:wb");
        expect(probe.getAttribute("data-widgets")).toBe("");
    });
});
