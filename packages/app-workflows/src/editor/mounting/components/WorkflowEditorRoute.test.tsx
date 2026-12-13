import React, { Suspense } from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DiContainerProvider } from "@webiny/app/shared/di/DiContainerProvider.js";
import { EventPublisher } from "@webiny/app/features/eventPublisher/abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { FormModelFactory } from "@webiny/app-admin";
import { RouterWithConfig } from "@webiny/app/config/RouterConfig.js";
import { useRouterConfig } from "@webiny/app/config/RouterConfig.js";
import { Route } from "@webiny/app/features/router/Route.js";
import { AdminConfig } from "@webiny/app-admin";
import { AdminLayout } from "@webiny/app-admin";
import { AdminConfigPlugin } from "@webiny/app-admin/config/AdminConfig.js";
import { AdminWithConfig } from "@webiny/app-admin/config/AdminConfig.js";
import { CompositionProvider } from "@webiny/react-composition";
import { createFakeAppAdapter } from "~/editor/testing/fakeEditorAppAdapter.js";
import { findElements } from "~/editor/testing/findElements.js";
import WorkflowEditorScreen from "./WorkflowEditorScreen.js";
import { ReviewServicesFeature } from "~/review/feature.js";
import { WorkflowConfigServicesFeature } from "~/config/feature.js";
import { WorkflowEditorServicesFeature } from "~/editor/feature.js";
import { WorkflowEditorPresenter } from "~/editor/presentation/editor/abstractions.js";
import { StepDrawerPresenter } from "~/editor/presentation/stepDrawer/abstractions.js";
import { EditorNoPermission } from "~/editor/presentation/editor/components/EditorNoPermission.js";
import { renderWithAdminUi } from "~/review/testing/renderWithAdminUi.js";
import type { WorkflowEditorRouteViewProps } from "./WorkflowEditorRouteView.js";
import type { WorkflowEditorRouteProps } from "./WorkflowEditorRoute.js";
import { WorkflowEditorRoute } from "./WorkflowEditorRoute.js";

const permission = vi.hoisted(() => {
    return { editor: true };
});

vi.mock("~/presentation/permissions/useWorkflowsPermission.js", () => {
    return {
        useWorkflowsPermission: () => {
            return { editor: permission.editor, reassign: false };
        }
    };
});

// The config is not under test here; the screen renders it next to the view.
vi.mock("~/editor/WorkflowEditorConfig.js", () => {
    return { WorkflowEditorConfig: () => null };
});

// The view is not under test here; the test looks at the props the route gives it.
vi.mock("./WorkflowEditorRouteView.js", () => {
    return { WorkflowEditorRouteView: () => null };
});

interface CapturedRoute {
    name: string;
    element: React.ReactElement;
}

interface CapturedRoutes {
    items: CapturedRoute[];
}

const captured: CapturedRoutes = { items: [] };

const editorRoute = new Route({ name: "Test/Workflows", path: "/test/workflows" });
const sentinelRoute = new Route({ name: "Test/Sentinel", path: "/test/sentinel" });

const Probe = () => {
    const routerConfig = useRouterConfig();
    captured.items = routerConfig.routes.map(item => {
        return { name: item.route.name, element: item.element };
    });
    const names = captured.items.map(item => item.name);

    return <div data-testid="probe" data-routes={names.join(",")} />;
};

const app = createFakeAppAdapter("cms");

const props: WorkflowEditorRouteProps = {
    route: editorRoute,
    appBreadcrumbName: "cms",
    appBreadcrumbLabel: "CMS",
    breadcrumbName: "cms.workflows",
    app
};

// Mirrors App.tsx: the config declarations and the admin plugin come before the router.
const mount = async (): Promise<CapturedRoute[]> => {
    render(
        <CompositionProvider>
            <WorkflowEditorRoute {...props} />
            <AdminConfig>
                <AdminConfig.Route route={sentinelRoute} element={<div />} />
            </AdminConfig>
            <AdminWithConfig>
                {AdminConfigPlugin}
                <RouterWithConfig>
                    <Probe />
                </RouterWithConfig>
            </AdminWithConfig>
        </CompositionProvider>
    );

    const probe = await screen.findByTestId("probe");
    // The sentinel route proves the router flushed its config, so a missing editor route is real.
    await vi.waitFor(() => {
        expect(probe.getAttribute("data-routes")).toContain("Test/Sentinel");
    });

    return captured.items;
};

const getEditorElement = (items: CapturedRoute[]): React.ReactElement => {
    const item = items.find(entry => entry.name === "Test/Workflows");
    if (!item) {
        throw new Error("The editor route is not registered.");
    }
    return item.element;
};

describe("WorkflowEditorRoute", () => {
    beforeEach(() => {
        permission.editor = true;
        captured.items = [];
    });

    afterEach(() => {
        cleanup();
    });

    it("registers the route for a viewer with the editor permission", async () => {
        const items = await mount();
        const names = items.map(item => item.name);

        expect(names).toContain("Test/Workflows");
    });

    it("registers the route and shows You don't have access to workflows without the editor permission; the editor view is not mounted", async () => {
        permission.editor = false;

        const items = await mount();
        const element = getEditorElement(items);
        const views = findElements(element, Suspense);
        const noAccess = findElements(element, EditorNoPermission);

        expect(views).toHaveLength(0);
        expect(noAccess).toHaveLength(1);

        renderWithAdminUi(noAccess[0]);

        expect(screen.getByText("You don't have access to workflows")).toBeTruthy();
        expect(
            screen.getByText(
                "Building workflows needs the Manage workflows permission. Ask an administrator to add it to your role."
            )
        ).toBeTruthy();
    });

    it("keeps the title and the breadcrumbs without the editor permission", async () => {
        permission.editor = false;

        const items = await mount();
        const element = getEditorElement(items);
        const layouts = findElements(element, AdminLayout);
        const titles = findElements(element, "title");
        const breadcrumbs = findElements(element, AdminConfig.Breadcrumb);
        const breadcrumbTexts = breadcrumbs.map(breadcrumb => {
            return `${breadcrumb.props.name}:${breadcrumb.props.label}`;
        });

        expect(layouts).toHaveLength(1);
        expect(titles[0].props.children).toBe("Workflows");
        expect(breadcrumbTexts).toEqual(["cms:CMS", "cms.workflows:Workflows"]);
    });

    it("gives the view the app adapter and the breadcrumb name", async () => {
        const items = await mount();
        const element = getEditorElement(items);

        const suspense = findElements(element, Suspense);
        const noAccess = findElements(element, EditorNoPermission);

        expect(suspense).toHaveLength(1);
        expect(noAccess).toHaveLength(0);
        const screenElement = React.Children.only(suspense[0].props.children);
        if (!React.isValidElement<WorkflowEditorRouteViewProps>(screenElement)) {
            throw new Error("The suspense holds no screen element.");
        }
        expect(Object.keys(screenElement.props)).toEqual(["route", "app", "breadcrumbName"]);
        expect(screenElement.props.breadcrumbName).toBe("cms.workflows");
        expect(screenElement.props.app).toBe(app);
    });

    it("renders the view inside the admin layout with the title and the two breadcrumbs", async () => {
        const items = await mount();
        const element = getEditorElement(items);

        const layouts = findElements(element, AdminLayout);
        const titles = findElements(element, "title");
        const breadcrumbs = findElements(element, AdminConfig.Breadcrumb);
        const breadcrumbTexts = breadcrumbs.map(breadcrumb => {
            return `${breadcrumb.props.name}:${breadcrumb.props.label}`;
        });

        expect(layouts).toHaveLength(1);
        expect(titles).toHaveLength(1);
        expect(titles[0].props.children).toBe("Workflows");
        expect(breadcrumbTexts).toEqual(["cms:CMS", "cms.workflows:Workflows"]);
    });
});

const createContainer = (): Container => {
    const container = new Container();
    container.registerInstance(Notifications, {
        notify: vi.fn(),
        success: vi.fn(),
        warning: vi.fn(),
        error: vi.fn(),
        getNotifications: vi.fn(),
        remove: vi.fn()
    });
    container.registerInstance(EventPublisher, { publish: vi.fn().mockResolvedValue(undefined) });
    container.registerInstance(MainGraphQLClient, { execute: vi.fn() });
    container.registerInstance(IdentityContext, {
        getIdentity: vi.fn(),
        setIdentity: vi.fn(),
        clear: vi.fn()
    });
    container.registerInstance(FormModelFactory, { create: vi.fn() });
    ReviewServicesFeature.register(container);
    WorkflowConfigServicesFeature.register(container);
    WorkflowEditorServicesFeature.register(container);
    return container;
};

describe("WorkflowEditorScreen", () => {
    afterEach(() => {
        cleanup();
    });

    it("registers the editor presenters once per container, so a remount keeps the same instance", () => {
        const container = createContainer();
        const screenProps: WorkflowEditorRouteViewProps = {
            route: editorRoute,
            app,
            breadcrumbName: "cms.workflows"
        };
        const tree = (
            <DiContainerProvider container={container}>
                <WorkflowEditorScreen {...screenProps} />
            </DiContainerProvider>
        );

        expect(() => container.resolve(StepDrawerPresenter)).toThrow();

        const first = render(tree);
        const before = container.resolve(StepDrawerPresenter);
        expect(container.resolve(WorkflowEditorPresenter)).toBeDefined();
        first.unmount();

        render(tree);

        expect(container.resolve(StepDrawerPresenter)).toBe(before);
    });
});
