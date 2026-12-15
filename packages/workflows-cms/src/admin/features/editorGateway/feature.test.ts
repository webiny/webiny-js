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
import { createWorkflowModelRowDto } from "@webiny/workflows/admin/editor/testing/editorFixtures.js";
import { createFolder } from "~/admin/testing/createFolder.js";
import { CmsWorkflowEditorFeature } from "./feature.js";

describe("CmsWorkflowEditorFeature", () => {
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
        CmsWorkflowEditorFeature.register(container);
    });

    it("registers only the CMS gateway under the shared app gateway token (R347, R362)", () => {
        const gateways = container.resolveAll(WorkflowEditorAppGateway);

        expect(gateways).toHaveLength(1);
        expect(gateways[0].app).toBe("cms");
    });

    it("registers the gateway as a singleton", () => {
        expect(container.resolve(WorkflowEditorAppGateway)).toBe(
            container.resolve(WorkflowEditorAppGateway)
        );
    });

    describe("the shared editor use cases over the CMS gateway", () => {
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

        it("runs the routing inspection with the bare model id", async () => {
            client.execute.mockResolvedValue({
                cms: {
                    inspectCmsEntryRouting: {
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
                    app: "cms",
                    stepConfig: { teams: ["team-2"], assignment: { strategy: "none", rules: [] } },
                    requesterId: "user-1",
                    folderId: null,
                    modelId: "article"
                })
            ).value;

            expect(inspection.ruleId).toBe("rule-2");
            expect(inspection.narrowedTeamId).toBe("team-2");
            expect(inspection.candidateIds).toEqual(["user-3"]);
            expect(inspection.candidateCount).toBe(4);
            expect(client.execute.mock.calls[0][0].variables.modelId).toBe("article");
            expect(client.execute.mock.calls[0][0].variables.folderId).toBeNull();
        });

        it("lists the folders of a model through the app-aco folder gateway", async () => {
            client.execute.mockResolvedValue({
                aco: {
                    listFolders: {
                        data: [
                            createFolder("folder-a", "Campaigns", "root"),
                            createFolder("folder-b", "Spring", "folder-a")
                        ],
                        error: null
                    }
                }
            });
            const useCase = container.resolve(ListAppFoldersUseCase);

            const result = await useCase.execute({ app: "cms", modelId: "article" });

            expect(result.value).toEqual([
                { id: "folder-a", path: "/Campaigns" },
                { id: "folder-b", path: "/Campaigns/Spring" }
            ]);
            expect(client.execute).toHaveBeenCalledTimes(1);
            expect(client.execute.mock.calls[0][0].variables).toEqual({
                type: "cms:article",
                limit: 10000
            });
        });

        it("fails with a DomainError when the folder query returns no data", async () => {
            client.execute.mockResolvedValue({
                aco: { listFolders: { data: null, error: { message: "Not allowed." } } }
            });
            const useCase = container.resolve(ListAppFoldersUseCase);

            const result = await useCase.execute({ app: "cms", modelId: "article" });

            expect(result.error).toBeInstanceOf(DomainError);
            expect(result.error?.message).toBe("Not allowed.");
        });

        it("answers false for a deleted folder, not an error", async () => {
            client.execute.mockResolvedValue({
                cms: { cmsEntryFolderExists: { data: false, error: null } }
            });
            const useCase = container.resolve(FolderExistsUseCase);

            const exists = (
                await useCase.execute({
                    app: "cms",
                    id: "folder-1",
                    type: "cms:article"
                })
            ).value;

            expect(exists).toBe(false);
            expect(client.execute.mock.calls[0][0].variables).toEqual({
                id: "folder-1",
                type: "cms:article"
            });
        });

        it("turns a rule validation error of the inspector into a GatewayError, wrapped in a DomainError, that keeps the rule id", async () => {
            const data = {
                stepId: "step-1",
                field: "config.assignment.rules.target",
                ruleId: "rule-1",
                workflowId: null
            };
            client.execute.mockResolvedValue({
                cms: {
                    inspectCmsEntryRouting: {
                        data: null,
                        error: {
                            code: "Workflows/Workflow/Validation",
                            message: "The target team is not one of the step's reviewing teams.",
                            data
                        }
                    }
                }
            });
            const useCase = container.resolve(InspectRoutingUseCase);

            const result = await useCase.execute({
                app: "cms",
                stepConfig: { teams: ["team-1"], assignment: { rules: [] } },
                requesterId: "user-1",
                folderId: null,
                modelId: "article"
            });

            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error).toMatchObject({
                code: "Workflows/Workflow/Validation",
                data
            });
        });

        it("lists the models with the page meta", async () => {
            client.execute.mockResolvedValue({
                cms: {
                    listCmsEntryWorkflowModels: {
                        data: [createWorkflowModelRowDto()],
                        meta: { cursor: "cursor-2", hasMoreItems: true },
                        error: null
                    }
                }
            });
            const useCase = container.resolve(ListWorkflowModelsUseCase);

            const page = (
                await useCase.execute({
                    app: "cms",
                    search: "",
                    hasWorkflow: null,
                    limit: 20,
                    after: null
                })
            ).value;

            expect(page.cursor).toBe("cursor-2");
            expect(page.hasMoreItems).toBe(true);
            expect(page.rows[0].model).toBe("cms.article");
        });

        it("keeps savedOn as the identical string from the read to the store (D131)", async () => {
            client.execute.mockResolvedValueOnce({
                cms: {
                    getCmsEntryWorkflow: {
                        data: createEditorWorkflowDto({ savedOn: "2026-10-18T09:15:30.123Z" }),
                        error: null
                    }
                }
            });
            client.execute.mockResolvedValueOnce({
                cms: {
                    storeCmsEntryWorkflow: {
                        data: createEditorWorkflowDto({ savedOn: "2026-10-18T09:20:00.000Z" }),
                        error: null
                    }
                }
            });
            const getWorkflow = container.resolve(GetWorkflowUseCase);
            const storeWorkflow = container.resolve(StoreWorkflowUseCase);

            const loaded = (await getWorkflow.execute({ app: "cms", id: "workflow-1" })).value;
            const stored = (
                await storeWorkflow.execute({
                    app: "cms",
                    data: { id: loaded.id, name: loaded.name, models: loaded.models, steps: [] },
                    savedOn: loaded.savedOn
                })
            ).value;

            expect(loaded.savedOn).toBe(EDITOR_SAVED_ON);
            expect(client.execute.mock.calls[1][0].variables.savedOn).toBe(EDITOR_SAVED_ON);
            expect(stored.savedOn).toBe("2026-10-18T09:20:00.000Z");
        });

        it("turns an envelope error into a GatewayError, wrapped in a DomainError, that keeps code and data", async () => {
            const data = {
                savedOn: "2026-10-18T10:00:00.000Z",
                savedBy: { displayName: "Grace" }
            };
            client.execute.mockResolvedValue({
                cms: {
                    storeCmsEntryWorkflow: {
                        data: null,
                        error: {
                            code: "Workflows/Workflow/Conflict",
                            message: "The workflow was changed.",
                            data
                        }
                    }
                }
            });
            const useCase = container.resolve(StoreWorkflowUseCase);

            const result = await useCase.execute({
                app: "cms",
                data: { id: "workflow-1", name: "A", models: ["cms.article"], steps: [] },
                savedOn: EDITOR_SAVED_ON
            });

            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error).toMatchObject({ code: "Workflows/Workflow/Conflict", data });
        });

        it("returns a failure of the client as a DomainError with the default code", async () => {
            client.execute.mockRejectedValue(new Error("Network down."));
            const useCase = container.resolve(DeleteWorkflowUseCase);

            const result = await useCase.execute({ app: "cms", id: "workflow-1" });

            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error.is(DomainError.DEFAULT_CODE)).toBe(true);
            expect(result.error.message).toBe("Network down.");
        });
    });
});
