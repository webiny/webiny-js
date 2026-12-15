// @vitest-environment jsdom
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { FolderModelProvider } from "@webiny/app-aco/features/folders/abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { DomainError } from "@webiny/feature/admin";
import { WorkflowEditorAppGateway } from "@webiny/workflows/admin/editor/appGateway/abstractions.js";
import { WorkflowEditorRepositoryFeature } from "@webiny/workflows/admin/editor/repository/feature.js";
import { ReviewRepositoryFeature } from "@webiny/workflows/admin/review/repository/feature.js";
import { DeleteWorkflowUseCase } from "@webiny/workflows/admin/editor/useCases/deleteWorkflow/abstractions.js";
import { DeleteWorkflowFeature } from "@webiny/workflows/admin/editor/useCases/deleteWorkflow/feature.js";
import { FolderExistsUseCase } from "@webiny/workflows/admin/editor/useCases/folderExists/abstractions.js";
import { FolderExistsFeature } from "@webiny/workflows/admin/editor/useCases/folderExists/feature.js";
import { ListAppFoldersUseCase } from "@webiny/workflows/admin/editor/useCases/listAppFolders/abstractions.js";
import { ListAppFoldersFeature } from "@webiny/workflows/admin/editor/useCases/listAppFolders/feature.js";
import { GetWorkflowUseCase } from "@webiny/workflows/admin/editor/useCases/getWorkflow/abstractions.js";
import { GetWorkflowFeature } from "@webiny/workflows/admin/editor/useCases/getWorkflow/feature.js";
import { InspectRoutingUseCase } from "@webiny/workflows/admin/editor/useCases/inspectRouting/abstractions.js";
import { InspectRoutingFeature } from "@webiny/workflows/admin/editor/useCases/inspectRouting/feature.js";
import { ListWorkflowModelsUseCase } from "@webiny/workflows/admin/editor/useCases/listWorkflowModels/abstractions.js";
import { ListWorkflowModelsFeature } from "@webiny/workflows/admin/editor/useCases/listWorkflowModels/feature.js";
import { StoreWorkflowUseCase } from "@webiny/workflows/admin/editor/useCases/storeWorkflow/abstractions.js";
import { StoreWorkflowFeature } from "@webiny/workflows/admin/editor/useCases/storeWorkflow/feature.js";
import { EDITOR_SAVED_ON } from "@webiny/workflows/admin/editor/testing/editorFixtures.js";
import { createEditorWorkflowDto } from "@webiny/workflows/admin/editor/testing/editorFixtures.js";
import { createRoutingInspectionDto } from "@webiny/workflows/admin/editor/testing/editorFixtures.js";
import { createFolder } from "~/admin/testing/createFolder.js";
import { WbWorkflowEditorFeature } from "./feature.js";

describe("WbWorkflowEditorFeature", () => {
    const client = { execute: vi.fn() };
    let container: Container;

    beforeEach(() => {
        client.execute.mockReset();

        container = new Container();
        container.registerInstance(MainGraphQLClient, client);
        container.registerInstance(FolderModelProvider, {
            getModel: vi.fn().mockRejectedValue(new Error("The folder model is not needed here.")),
            getGraphQLSelection: vi.fn().mockResolvedValue("{ id title parentId }")
        });
        WbWorkflowEditorFeature.register(container);
    });

    it("registers only the WB gateway under the shared app gateway token (R347, R362)", () => {
        const gateways = container.resolveAll(WorkflowEditorAppGateway);

        expect(gateways).toHaveLength(1);
        expect(gateways[0].app).toBe("wb");
    });

    it("registers the gateway as a singleton", () => {
        expect(container.resolve(WorkflowEditorAppGateway)).toBe(
            container.resolve(WorkflowEditorAppGateway)
        );
    });

    describe("the shared editor use cases over the WB gateway", () => {
        beforeEach(() => {
            WorkflowEditorRepositoryFeature.register(container);
            // The store and delete use cases clear the review workflow cache (R350).
            ReviewRepositoryFeature.register(container);
            ListWorkflowModelsFeature.register(container);
            GetWorkflowFeature.register(container);
            StoreWorkflowFeature.register(container);
            DeleteWorkflowFeature.register(container);
            InspectRoutingFeature.register(container);
            FolderExistsFeature.register(container);
            ListAppFoldersFeature.register(container);
        });

        it("runs the routing inspection without a model", async () => {
            client.execute.mockResolvedValue({
                websiteBuilder: {
                    inspectWebsiteBuilderPageRouting: {
                        data: createRoutingInspectionDto({
                            ruleId: "rule-2",
                            narrowedTeamId: "team-2",
                            candidateIds: ["user-3"],
                            candidateCount: 4
                        }),
                        error: null
                    }
                }
            });
            const useCase = container.resolve(InspectRoutingUseCase);

            const inspection = (
                await useCase.execute({
                    app: "wb",
                    stepConfig: { teams: ["team-2"], assignment: { strategy: "none", rules: [] } },
                    requesterId: "user-1",
                    folderId: null,
                    modelId: "page"
                })
            ).value;

            expect(inspection.ruleId).toBe("rule-2");
            expect(inspection.narrowedTeamId).toBe("team-2");
            expect(inspection.candidateIds).toEqual(["user-3"]);
            expect(inspection.candidateCount).toBe(4);
            expect(client.execute.mock.calls[0][0].variables).not.toHaveProperty("modelId");
        });

        it("lists the page folders through the app-aco folder gateway", async () => {
            client.execute.mockResolvedValue({
                aco: {
                    listFolders: {
                        data: [
                            createFolder("folder-a", "Landing pages", "root"),
                            createFolder("folder-b", "Autumn", "folder-a")
                        ],
                        error: null
                    }
                }
            });
            const useCase = container.resolve(ListAppFoldersUseCase);

            const result = await useCase.execute({ app: "wb", modelId: "page" });

            expect(result.value).toEqual([
                { id: "folder-a", path: "/Landing pages" },
                { id: "folder-b", path: "/Landing pages/Autumn" }
            ]);
            expect(client.execute).toHaveBeenCalledTimes(1);
            expect(client.execute.mock.calls[0][0].variables).toEqual({
                type: "wb:page",
                limit: 10000
            });
        });

        it("fails with a DomainError when the folder query returns no data", async () => {
            client.execute.mockResolvedValue({
                aco: { listFolders: { data: null, error: { message: "Not allowed." } } }
            });
            const useCase = container.resolve(ListAppFoldersUseCase);

            const result = await useCase.execute({ app: "wb", modelId: "page" });

            expect(result.error).toBeInstanceOf(DomainError);
            expect(result.error?.message).toBe("Not allowed.");
        });

        it("answers false for a deleted folder, not an error", async () => {
            client.execute.mockResolvedValue({
                websiteBuilder: { websiteBuilderPageFolderExists: { data: false, error: null } }
            });
            const useCase = container.resolve(FolderExistsUseCase);

            const exists = (await useCase.execute({ app: "wb", id: "folder-1", type: "wb:page" }))
                .value;

            expect(exists).toBe(false);
            expect(client.execute.mock.calls[0][0].variables).toEqual({ id: "folder-1" });
        });

        it("lists the single Pages row", async () => {
            client.execute.mockResolvedValue({
                websiteBuilder: {
                    listWebsiteBuilderPageWorkflows: {
                        data: [
                            {
                                id: "workflow-1",
                                name: "Page review",
                                models: ["wb.page"],
                                steps: [{ id: "step-1" }]
                            }
                        ],
                        error: null
                    }
                }
            });
            const useCase = container.resolve(ListWorkflowModelsUseCase);

            const page = (
                await useCase.execute({
                    app: "wb",
                    search: "",
                    hasWorkflow: null,
                    limit: 20,
                    after: null
                })
            ).value;

            expect(page.rows).toEqual([
                {
                    model: "wb.page",
                    modelId: "page",
                    name: "Pages",
                    workflow: { id: "workflow-1", name: "Page review", stepCount: 1 }
                }
            ]);
            expect(page.cursor).toBeNull();
            expect(page.hasMoreItems).toBe(false);
        });

        it("keeps savedOn as the identical string from the read to the store (D131)", async () => {
            client.execute.mockResolvedValueOnce({
                websiteBuilder: {
                    getWebsiteBuilderPageWorkflow: {
                        data: createEditorWorkflowDto({ models: ["wb.page"] }),
                        error: null
                    }
                }
            });
            client.execute.mockResolvedValueOnce({
                websiteBuilder: {
                    storeWebsiteBuilderPageWorkflow: {
                        data: createEditorWorkflowDto({ models: ["wb.page"] }),
                        error: null
                    }
                }
            });
            const getWorkflow = container.resolve(GetWorkflowUseCase);
            const storeWorkflow = container.resolve(StoreWorkflowUseCase);

            const loaded = (await getWorkflow.execute({ app: "wb", id: "workflow-1" })).value;
            await storeWorkflow.execute({
                app: "wb",
                data: { id: loaded.id, name: loaded.name, models: loaded.models, steps: [] },
                savedOn: loaded.savedOn
            });

            expect(client.execute.mock.calls[1][0].variables.savedOn).toBe(EDITOR_SAVED_ON);
        });

        it("turns an envelope error into a GatewayError, wrapped in a DomainError, that keeps code and data", async () => {
            const data = { count: 1, reviews: [{ reviewId: "review-1" }] };
            client.execute.mockResolvedValue({
                websiteBuilder: {
                    deleteWebsiteBuilderPageWorkflow: {
                        data: null,
                        error: {
                            code: "Workflows/Workflow/HasActiveReviews",
                            message: "In use.",
                            data
                        }
                    }
                }
            });
            const useCase = container.resolve(DeleteWorkflowUseCase);

            const result = await useCase.execute({ app: "wb", id: "workflow-1" });

            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error).toMatchObject({
                code: "Workflows/Workflow/HasActiveReviews",
                data
            });
        });

        it("returns a failure of the client as a DomainError with the default code", async () => {
            client.execute.mockRejectedValue(new Error("Network down."));
            const useCase = container.resolve(GetWorkflowUseCase);

            const result = await useCase.execute({ app: "wb", id: "workflow-1" });

            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error.is(DomainError.DEFAULT_CODE)).toBe(true);
            expect(result.error.message).toBe("Network down.");
        });
    });
});
