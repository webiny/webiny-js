// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DiContainerProvider } from "@webiny/app/shared/di/DiContainerProvider.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { FeatureFlagsService } from "@webiny/app-admin/features/featureFlags/abstractions.js";
import { FeatureFlags } from "@webiny/feature-flags";
import { FolderModelProvider } from "@webiny/app-aco/features/folders/abstractions.js";
import { ListFoldersGateway } from "@webiny/app-aco/features/folders/listFolders/abstractions.js";
import { WebsocketEventHandler } from "@webiny/app-websockets/events/abstractions.js";
import { AppReviewRowProvider } from "@webiny/workflows/admin/review/mounting/AppReviewRowProvider.js";
import { ReviewNotificationHandler } from "@webiny/workflows/admin/review/mounting/ReviewNotificationHandler.js";
import { ReviewNotificationService } from "@webiny/workflows/admin/review/notifications/abstractions.js";
import { ReviewActivity } from "@webiny/workflows/admin/review/activity/abstractions.js";
import { ReviewChangeMessageHandler } from "@webiny/workflows/admin/review/mounting/ReviewChangeMessageHandler.js";
import { WbReviewRowProvider } from "~/admin/features/gateway/WbReviewRowProvider/abstractions.js";
import { WbReviewGateway } from "~/admin/features/gateway/WbReviewGateway/WbReviewGateway.js";
import { WbReviewContentAdapter } from "~/admin/features/gateway/WbReviewContentAdapter/abstractions.js";
import { CompositionProvider } from "@webiny/react-composition";
import { WorkflowsAdminApp } from "@webiny/workflows/admin/app.js";
import { WorkflowEditorAppGateway } from "@webiny/workflows/admin/editor/appGateway/abstractions.js";
import { WorkflowEditorGateway } from "@webiny/workflows/admin/editor/gateway/abstractions.js";
import { WorkflowEditorRepositoryFeature } from "@webiny/workflows/admin/editor/repository/feature.js";
import { GetWorkflowUseCase } from "@webiny/workflows/admin/editor/useCases/getWorkflow/abstractions.js";
import { InspectRoutingUseCase } from "@webiny/workflows/admin/editor/useCases/inspectRouting/abstractions.js";
import { InspectRoutingFeature } from "@webiny/workflows/admin/editor/useCases/inspectRouting/feature.js";
import { createEditorWorkflowDto } from "@webiny/workflows/admin/editor/testing/editorFixtures.js";
import { createFakeEditorAppGateway } from "@webiny/workflows/admin/editor/testing/fakeWorkflowEditorAppGateway.js";
import { WbWorkflowEditorAppAdapter } from "~/admin/features/editorMounting/abstractions.js";
import { createFolder } from "~/admin/testing/createFolder.js";
import { ReviewAppGateway } from "@webiny/workflows/admin/review/appGateway/abstractions.js";
import { ReviewGateway as ReviewGatewayAbstraction } from "@webiny/workflows/admin/review/gateway/abstractions.js";
import { ReviewServicesFeature } from "@webiny/workflows/admin/review/feature.js";
import { createFakeReviewAppGateway } from "@webiny/workflows/admin/review/testing/fakeReviewAppGateway.js";
import { createReviewDto } from "@webiny/workflows/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlagsDto } from "@webiny/workflows/admin/review/testing/reviewFixtures.js";
import { WebsiteBuilderWorkflows } from "./index.js";

vi.mock("~/admin/Routes/index.js", () => {
    return { WebsiteBuilderWorkflowsMenu: () => null };
});

vi.mock("~/admin/Components/index.js", () => {
    return {
        PageEditorConfig: () => null,
        PagesList: () => null
    };
});

vi.mock("~/admin/Components/ContentReviews/WbContentReviews.js", () => {
    return { WbContentReviews: () => <div data-testid="wb-content-reviews" /> };
});

vi.mock("~/admin/presentation/page/PageList/feature.js", () => {
    return {
        PageListWorkflowsFeature: {
            name: "Mock",
            register: () => undefined,
            resolve: () => undefined
        }
    };
});

vi.mock("~/admin/presentation/page/PageGet/feature.js", () => {
    return {
        PageGetWorkflowsFeature: {
            name: "Mock",
            register: () => undefined,
            resolve: () => undefined
        }
    };
});

vi.mock("@webiny/workflows/admin/presentation/permissions/index.js", async importOriginal => {
    const actual =
        await importOriginal<
            typeof import("@webiny/workflows/admin/presentation/permissions/index.js")
        >();
    return { ...actual, SecurityPermissions: () => null };
});

vi.mock("@webiny/workflows/admin/editor/WorkflowEditorConfig.js", () => {
    return { WorkflowEditorConfig: () => null };
});

vi.mock("@webiny/workflows/admin/settings/mounting/ExclusionsSettings.js", () => {
    return { ExclusionsSettings: () => null };
});

vi.mock(
    "@webiny/workflows/admin/review/publishingOverrides/components/ForcePublishConfirmConfig.js",
    () => {
        return { ForcePublishConfirmConfig: () => null };
    }
);

vi.mock("@webiny/workflows/admin/review/trash/components/ActiveReviewWarningConfig.js", () => {
    return { ActiveReviewWarningConfig: () => null };
});

describe("WebsiteBuilderWorkflows composition", () => {
    const createContainer = (isEnabled: boolean): Container => {
        const flagsService: FeatureFlagsService.Interface = {
            getFlags: () => new FeatureFlags({ advancedPublishingWorkflow: isEnabled }),
            isLoaded: () => true,
            loadFlags: async () => undefined
        };
        const container = new Container();
        container.registerInstance(FeatureFlagsService, flagsService);
        container.registerInstance(MainGraphQLClient, { execute: vi.fn() });
        container.registerInstance(ReviewNotificationService, { handle: vi.fn() });
        container.registerInstance(ReviewActivity, { subscribe: vi.fn(), notify: vi.fn() });
        // app-aco's module registers the folder model provider in the real admin.
        container.registerInstance(FolderModelProvider, {
            getModel: vi.fn().mockRejectedValue(new Error("The folder model is not needed here.")),
            getGraphQLSelection: vi.fn().mockResolvedValue("{ id title parentId }")
        });
        return container;
    };

    it("sends the routing inspection of the editor through the WB gateway with the flag on", async () => {
        const container = createContainer(true);
        // The data layer of app-workflows, which WorkflowsAdminApp registers in the admin.
        WorkflowEditorRepositoryFeature.register(container);
        InspectRoutingFeature.register(container);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );
        const client = container.resolve(MainGraphQLClient);
        vi.mocked(client.execute).mockResolvedValue({
            websiteBuilder: {
                inspectWebsiteBuilderPageRouting: {
                    data: {
                        owner: null,
                        source: "pool",
                        ruleId: null,
                        strategy: "none",
                        narrowedTeamId: null,
                        candidateIds: [],
                        candidateCount: 0,
                        trace: [],
                        skipped: []
                    },
                    error: null
                }
            }
        });

        const useCase = container.resolve(InspectRoutingUseCase);
        const inspection = (
            await useCase.execute({
                app: "wb",
                stepConfig: { teams: ["team-1"], assignment: { strategy: "none", rules: [] } },
                requesterId: "user-1",
                folderId: null,
                modelId: null
            })
        ).value;

        const calls = vi.mocked(client.execute).mock.calls;
        const lastRequest = calls[calls.length - 1][0];
        expect(inspection.source).toBe("pool");
        expect(lastRequest.query).toContain("inspectWebsiteBuilderPageRouting");
    });

    it("registers the Content Reviews row provider and the notification handler with the flag on", () => {
        const container = createContainer(true);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        expect(container.resolve(WbReviewRowProvider)).toBeInstanceOf(AppReviewRowProvider);
        const handlers = container.resolveAll(WebsocketEventHandler);
        expect(handlers.some(handler => handler instanceof ReviewNotificationHandler)).toBe(true);
    });

    it("registers neither the row provider nor the notification handler with the flag off", () => {
        const container = createContainer(false);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        expect(() => container.resolve(WbReviewRowProvider)).toThrow("No registration found");
        const handlers = container.resolveAll(WebsocketEventHandler);
        expect(handlers.some(handler => handler instanceof ReviewNotificationHandler)).toBe(false);
    });

    it("registers the change message handler with the flag on", () => {
        const container = createContainer(true);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        const handlers = container.resolveAll(WebsocketEventHandler);
        expect(handlers.some(handler => handler instanceof ReviewChangeMessageHandler)).toBe(true);
    });

    it("registers no change message handler with the flag off", () => {
        const container = createContainer(false);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        const handlers = container.resolveAll(WebsocketEventHandler);
        expect(handlers.some(handler => handler instanceof ReviewChangeMessageHandler)).toBe(false);
    });

    it("mounts the Content Reviews route glue with the flag on", () => {
        const container = createContainer(true);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        expect(screen.queryByTestId("wb-content-reviews")).not.toBeNull();
    });

    it("mounts no Content Reviews glue with the flag off", () => {
        const container = createContainer(false);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        expect(screen.queryByTestId("wb-content-reviews")).toBeNull();
    });

    it("registers the WB editor gateway under the shared token and the WB editor adapter with the flag on (R347)", () => {
        const container = createContainer(true);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        const adapter = container.resolve(WbWorkflowEditorAppAdapter);
        const contentAdapter = container.resolve(WbReviewContentAdapter);

        expect(adapter.appKind).toBe("wb");
        expect(adapter.contentAdapter).toBe(contentAdapter);
        // The WB editor gateway is registered under the shared app gateway token (R347).
        const gateways = container.resolveAll(WorkflowEditorAppGateway);
        expect(gateways).toHaveLength(1);
        expect(gateways[0].app).toBe("wb");
    });

    it("lists the folders of a model through the editor gateway with the flag on", async () => {
        const container = createContainer(true);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );
        const client = container.resolve(MainGraphQLClient);
        vi.mocked(client.execute).mockResolvedValue({
            aco: {
                listFolders: {
                    data: [createFolder("folder-a", "Landing pages", "root")],
                    error: null
                }
            }
        });

        const [gateway] = container.resolveAll(WorkflowEditorAppGateway);
        const folders = await gateway.listFolders({ modelId: "page" });

        expect(folders).toEqual({
            data: [{ id: "folder-a", path: "/Landing pages" }],
            error: null
        });
    });

    it("registers no folder gateway with the flag off", () => {
        const container = createContainer(false);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        expect(() => container.resolve(ListFoldersGateway)).toThrow("No registration found");
    });

    it("registers neither the WB editor gateway nor the WB editor adapter with the flag off", () => {
        const container = createContainer(false);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        expect(() => container.resolve(WbWorkflowEditorAppAdapter)).toThrow(
            "No registration found"
        );
        expect(container.resolveAll(WorkflowEditorAppGateway)).toEqual([]);
    });

    it("routes the editor by app only after the render: wb to the WB gateway, cms to the other app (R349, R362)", async () => {
        const container = createContainer(true);
        WorkflowEditorRepositoryFeature.register(container);
        const cmsGateway = createFakeEditorAppGateway("cms");
        cmsGateway.getWorkflow.mockResolvedValue({
            data: createEditorWorkflowDto({ id: "workflow-cms" }),
            error: null
        });
        // A factory runs each time a routing gateway collects the app gateways, so it counts the builds.
        const createCmsGateway = vi.fn(() => cmsGateway);
        container.registerFactory(WorkflowEditorAppGateway, createCmsGateway);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        expect(createCmsGateway).not.toHaveBeenCalled();
        const client = container.resolve(MainGraphQLClient);
        vi.mocked(client.execute).mockClear();
        vi.mocked(client.execute).mockResolvedValue({
            websiteBuilder: {
                getWebsiteBuilderPageWorkflow: {
                    data: createEditorWorkflowDto({ id: "workflow-wb", models: ["wb.page"] }),
                    error: null
                }
            }
        });

        const gateway = container.resolve(WorkflowEditorGateway);
        const wb = await gateway.getWorkflow({ app: "wb", id: "workflow-wb" });
        const cms = await gateway.getWorkflow({ app: "cms", id: "workflow-cms" });

        expect(createCmsGateway).toHaveBeenCalledTimes(1);
        expect(wb.id).toBe("workflow-wb");
        expect(cms.id).toBe("workflow-cms");
        expect(vi.mocked(client.execute)).toHaveBeenCalledTimes(1);
        expect(vi.mocked(client.execute).mock.calls[0][0].query).toContain(
            "getWebsiteBuilderPageWorkflow"
        );
        expect(cmsGateway.getWorkflow).toHaveBeenCalledWith("workflow-cms");
    });

    it("routes no editor operation to the WB with the flag off", async () => {
        const container = createContainer(false);
        WorkflowEditorRepositoryFeature.register(container);
        const cmsGateway = createFakeEditorAppGateway("cms");
        container.registerInstance(WorkflowEditorAppGateway, cmsGateway);

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );
        const gateway = container.resolve(WorkflowEditorGateway);
        const client = container.resolve(MainGraphQLClient);

        await expect(gateway.getWorkflow({ app: "wb", id: "workflow-wb" })).rejects.toThrow(
            'No workflows app is registered for "wb".'
        );
        expect(vi.mocked(client.execute)).not.toHaveBeenCalled();
    });

    it("routes the editor of each app to its own gateway with the engine and a second app rendered in admin order (R349, A113, R362)", async () => {
        const container = createContainer(true);
        // A fake second app registered ahead of the WB one, as the admin's order does.
        const cmsGateway = createFakeEditorAppGateway("cms");
        cmsGateway.getWorkflow.mockResolvedValue({
            data: createEditorWorkflowDto({ id: "workflow-cms" }),
            error: null
        });
        container.registerInstance(WorkflowEditorAppGateway, cmsGateway);

        render(
            <DiContainerProvider container={container}>
                <CompositionProvider>
                    <WorkflowsAdminApp />
                    <WebsiteBuilderWorkflows />
                </CompositionProvider>
            </DiContainerProvider>
        );
        const client = container.resolve(MainGraphQLClient);
        vi.mocked(client.execute).mockClear();
        vi.mocked(client.execute).mockResolvedValueOnce({
            websiteBuilder: {
                getWebsiteBuilderPageWorkflow: {
                    data: createEditorWorkflowDto({ id: "workflow-wb", models: ["wb.page"] }),
                    error: null
                }
            }
        });

        const getWorkflow = container.resolve(GetWorkflowUseCase);
        const cms = (await getWorkflow.execute({ app: "cms", id: "workflow-cms" })).value;
        const wb = (await getWorkflow.execute({ app: "wb", id: "workflow-wb" })).value;

        const calls = vi.mocked(client.execute).mock.calls;
        expect(cms.id).toBe("workflow-cms");
        expect(wb.id).toBe("workflow-wb");
        expect(calls).toHaveLength(1);
        expect(calls[0][0].query).toContain("getWebsiteBuilderPageWorkflow");
        expect(cmsGateway.getWorkflow).toHaveBeenCalledWith("workflow-cms");
        const apps = container.resolveAll(WorkflowEditorAppGateway).map(gateway => gateway.app);
        expect(apps).toEqual(["cms", "wb"]);
    });
    it("registers WbReviewGateway itself under the shared token only with the flag on (R358)", () => {
        const enabled = createContainer(true);
        const disabled = createContainer(false);

        render(
            <DiContainerProvider container={enabled}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );
        render(
            <DiContainerProvider container={disabled}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );

        const registered = enabled.resolveAll(ReviewAppGateway);
        expect(registered.map(appGateway => appGateway.app)).toEqual(["wb"]);
        expect(Object.getPrototypeOf(registered[0])).toBe(WbReviewGateway.prototype);
        expect(disabled.resolveAll(ReviewAppGateway)).toEqual([]);
    });

    it("routes the page namespace to the WB gateway and CMS namespaces to the other app, built after the render (Review Focus 10, R362)", async () => {
        const container = createContainer(true);
        // The review data features of app-workflows, as WorkflowsAdminApp registers them.
        ReviewServicesFeature.register(container);
        const cmsStub = createFakeReviewAppGateway("cms", ["cms.article"]);
        const phases: string[] = [];
        let phase = "render";
        container.registerFactory(ReviewAppGateway, () => {
            phases.push(phase);
            return cmsStub;
        });

        render(
            <DiContainerProvider container={container}>
                <WebsiteBuilderWorkflows />
            </DiContainerProvider>
        );
        phase = "after";

        const gateway = container.resolve(ReviewGatewayAbstraction);
        const client = container.resolve(MainGraphQLClient);
        const pageReviewDto = createReviewDto({ id: "review-2" });
        const pageReview = createReviewWithFlagsDto({ review: pageReviewDto });
        vi.mocked(client.execute).mockResolvedValue({
            websiteBuilder: { getWebsiteBuilderPageTargetReview: { data: pageReview, error: null } }
        });
        cmsStub.getTargetReview.mockResolvedValue({
            data: createReviewWithFlagsDto(),
            error: null
        });

        const wbTarget = { namespace: "wb.page", targetRevisionId: "page-2#0001" };
        const cmsTarget = { namespace: "cms.article", targetRevisionId: "entry-1#0001" };
        const wbReview = await gateway.getTargetReview(wbTarget);
        const cmsReview = await gateway.getTargetReview(cmsTarget);

        expect(phases).toEqual(["after"]);
        expect(gateway.getApp("wb.page")).toBe("wb");
        expect(gateway.getApp("cms.article")).toBe("cms");
        expect(wbReview?.review.id).toBe("review-2");
        expect(cmsReview?.review.id).toBe("review-1");
        const queries = vi.mocked(client.execute).mock.calls.map(call => call[0].query as string);
        expect(
            queries.filter(query => query.includes("getWebsiteBuilderPageTargetReview("))
        ).toHaveLength(1);
        expect(cmsStub.getTargetReview).toHaveBeenCalledWith(cmsTarget);
    });

    it("routes cms.article to the other app and wb.page to WB when the roots render in the admin's order (Review Focus 10, R349, R362)", async () => {
        const container = createContainer(true);
        // A fake second app registered ahead of the WB one, as the admin's order does.
        const cmsStub = createFakeReviewAppGateway("cms", ["cms.article"]);
        cmsStub.getTargetReview.mockResolvedValue({
            data: createReviewWithFlagsDto(),
            error: null
        });
        container.registerInstance(ReviewAppGateway, cmsStub);

        render(
            <DiContainerProvider container={container}>
                <CompositionProvider>
                    <WorkflowsAdminApp />
                    <WebsiteBuilderWorkflows />
                </CompositionProvider>
            </DiContainerProvider>
        );

        const gateway = container.resolve(ReviewGatewayAbstraction);
        const client = container.resolve(MainGraphQLClient);
        const pageReviewDto = createReviewDto({ id: "review-2" });
        const pageReview = createReviewWithFlagsDto({ review: pageReviewDto });
        vi.mocked(client.execute).mockResolvedValue({
            websiteBuilder: { getWebsiteBuilderPageTargetReview: { data: pageReview, error: null } }
        });

        const cmsTarget = { namespace: "cms.article", targetRevisionId: "entry-1#0001" };
        await gateway.getTargetReview(cmsTarget);
        await gateway.getTargetReview({ namespace: "wb.page", targetRevisionId: "page-2#0001" });

        expect(gateway.getApp("cms.article")).toBe("cms");
        expect(gateway.getApp("wb.page")).toBe("wb");
        const queries = vi.mocked(client.execute).mock.calls.map(call => call[0].query as string);
        expect(cmsStub.getTargetReview).toHaveBeenCalledWith(cmsTarget);
        expect(
            queries.filter(query => query.includes("getWebsiteBuilderPageTargetReview("))
        ).toHaveLength(1);
    });
});
