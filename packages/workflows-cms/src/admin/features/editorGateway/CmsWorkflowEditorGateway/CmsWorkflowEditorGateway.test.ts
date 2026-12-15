// @vitest-environment jsdom
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { ROOT_FOLDER } from "@webiny/app-aco/constants.js";
import { ListFoldersGateway } from "@webiny/app-aco/features/folders/listFolders/abstractions.js";
import { RootFolder } from "@webiny/app-aco/domain/folder/RootFolder.js";
import { createFolder } from "~/admin/testing/createFolder.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { ERROR_FIELDS } from "@webiny/workflows/admin/review/gateway/reviewFields.js";
import { EDITOR_ROUTING_INSPECTION_FIELDS } from "@webiny/workflows/admin/editor/gateway/editorFields.js";
import { EDITOR_WORKFLOW_FIELDS } from "@webiny/workflows/admin/editor/gateway/editorFields.js";
import type { EditorWorkflowInput } from "@webiny/workflows/admin/editor/domain/types.js";
import type { FolderExistsParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { InspectRoutingParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import { EDITOR_SAVED_ON } from "@webiny/workflows/admin/editor/testing/editorFixtures.js";
import { createEditorWorkflowDto } from "@webiny/workflows/admin/editor/testing/editorFixtures.js";
import { createRoutingInspectionDto } from "@webiny/workflows/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRowDto } from "@webiny/workflows/admin/editor/testing/editorFixtures.js";
import { WorkflowEditorAppGateway as GatewayAbstraction } from "@webiny/workflows/admin/editor/appGateway/abstractions.js";
import { CmsWorkflowEditorGateway } from "./CmsWorkflowEditorGateway.js";

const input: EditorWorkflowInput = {
    id: "workflow-1",
    name: "Article review",
    models: ["cms.article"],
    steps: [
        {
            id: "step-1",
            title: "Editorial check",
            color: "var(--color-primary-500)",
            description: null,
            type: "review",
            notifications: [{ id: "e-mail" }],
            config: { teams: ["team-1"] }
        }
    ]
};

const inspectParams: InspectRoutingParams = {
    stepConfig: {
        teams: ["team-1"],
        assignment: {
            strategy: "roundRobin",
            allowManualPick: false,
            rules: [{ id: "rule-1", conditions: {}, target: { type: "team", id: "team-1" } }]
        }
    },
    requesterId: "user-1",
    folderId: "folder-1",
    modelId: "article"
};

const folderParams: FolderExistsParams = { id: "folder-1", type: "cms:article" };

describe("CmsWorkflowEditorGateway", () => {
    const client = { execute: vi.fn() };
    // Mirrors the gateway of app-aco: the virtual root row comes first.
    const listFoldersExecute = vi.fn<ListFoldersGateway.Interface["execute"]>();
    let gateway: GatewayAbstraction.Interface;

    beforeEach(() => {
        client.execute.mockReset();
        listFoldersExecute.mockReset();

        const container = new Container();
        container.registerInstance(MainGraphQLClient, client);
        container.registerInstance(ListFoldersGateway, { execute: listFoldersExecute });
        container.register(CmsWorkflowEditorGateway);
        gateway = container.resolve(GatewayAbstraction);
    });

    it("declares the cms app, the key the routing gateway picks it by (R347)", () => {
        expect(gateway.app).toBe("cms");
    });

    describe("listModels", () => {
        it("sends search, limit and after and folds data and meta into one page", async () => {
            const rows = [createWorkflowModelRowDto()];
            client.execute.mockResolvedValue({
                cms: {
                    listCmsEntryWorkflowModels: {
                        data: rows,
                        meta: { cursor: "cursor-2", hasMoreItems: true },
                        error: null
                    }
                }
            });

            const result = await gateway.listModels({
                search: "art",
                hasWorkflow: true,
                limit: 20,
                after: "cursor-1"
            });

            expect(result).toEqual({
                data: { rows, meta: { cursor: "cursor-2", hasMoreItems: true } },
                error: null
            });
            expect(client.execute).toHaveBeenCalledTimes(1);
            const request = client.execute.mock.calls[0][0];
            expect(request.variables).toEqual({
                search: "art",
                hasWorkflow: true,
                limit: 20,
                after: "cursor-1"
            });
            expect(request.query).toContain(
                "listCmsEntryWorkflowModels(search: $search, hasWorkflow: $hasWorkflow, limit: $limit, after: $after)"
            );
            expect(request.query).toContain("meta");
            expect(request.query).toContain(ERROR_FIELDS);
        });

        it("selects the model, its name and the bound workflow's id and name", async () => {
            client.execute.mockResolvedValue({
                cms: { listCmsEntryWorkflowModels: { data: [], meta: null, error: null } }
            });

            await gateway.listModels({ search: "", hasWorkflow: null, limit: 20, after: null });

            const query: string = client.execute.mock.calls[0][0].query;
            expect(query).toMatch(
                /model\s+modelId\s+name\s+workflow\s*\{\s*id\s+name\s+stepCount\s*\}/
            );
        });

        it("sends an empty search as null", async () => {
            client.execute.mockResolvedValue({
                cms: { listCmsEntryWorkflowModels: { data: [], meta: null, error: null } }
            });

            await gateway.listModels({ search: "", hasWorkflow: null, limit: 20, after: null });

            const request = client.execute.mock.calls[0][0];
            expect(request.variables).toEqual({
                search: null,
                hasWorkflow: null,
                limit: 20,
                after: null
            });
        });

        it("answers the default meta when the server sends none", async () => {
            client.execute.mockResolvedValue({
                cms: { listCmsEntryWorkflowModels: { data: [], meta: null, error: null } }
            });

            const result = await gateway.listModels({
                search: "",
                hasWorkflow: null,
                limit: 20,
                after: null
            });

            expect(result).toEqual({
                data: { rows: [], meta: { cursor: null, hasMoreItems: false } },
                error: null
            });
        });

        it("answers an error envelope without data and does not throw (R204)", async () => {
            const error = { code: "Workflows/Workflow/NotAuthorized", message: "No.", data: null };
            client.execute.mockResolvedValue({
                cms: { listCmsEntryWorkflowModels: { data: null, meta: null, error } }
            });

            const result = await gateway.listModels({
                search: "",
                hasWorkflow: null,
                limit: 20,
                after: null
            });

            expect(result).toEqual({ data: null, error });
        });

        it("answers neither data nor error when the server sends neither", async () => {
            client.execute.mockResolvedValue({
                cms: { listCmsEntryWorkflowModels: { data: null, meta: null, error: null } }
            });

            const result = await gateway.listModels({
                search: "",
                hasWorkflow: null,
                limit: 20,
                after: null
            });

            expect(result).toEqual({ data: null, error: null });
        });

        it("lets a transport failure pass as it is", async () => {
            const failure = new Error("Network down.");
            client.execute.mockRejectedValue(failure);

            await expect(
                gateway.listModels({ search: "", hasWorkflow: null, limit: 20, after: null })
            ).rejects.toBe(failure);
        });
    });

    describe("getWorkflow", () => {
        it("reads the workflow by id and returns the envelope as it is", async () => {
            const envelope = { data: createEditorWorkflowDto(), error: null };
            client.execute.mockResolvedValue({ cms: { getCmsEntryWorkflow: envelope } });

            const result = await gateway.getWorkflow("workflow-1");

            expect(result).toEqual(envelope);
            const request = client.execute.mock.calls[0][0];
            expect(request.variables).toEqual({ id: "workflow-1" });
            expect(request.query).toContain("getCmsEntryWorkflow(id: $id)");
            expect(request.query).toContain(EDITOR_WORKFLOW_FIELDS);
            expect(request.query).toContain(ERROR_FIELDS);
        });

        it("returns an error envelope as it is", async () => {
            const envelope = {
                data: null,
                error: { code: "Workflows/Workflow/NotFound", message: "Gone.", data: { id: "x" } }
            };
            client.execute.mockResolvedValue({ cms: { getCmsEntryWorkflow: envelope } });

            expect(await gateway.getWorkflow("x")).toEqual(envelope);
        });
    });

    describe("storeWorkflow", () => {
        it("sends the data and the loaded savedOn string unchanged (D131)", async () => {
            const envelope = { data: createEditorWorkflowDto(), error: null };
            client.execute.mockResolvedValue({ cms: { storeCmsEntryWorkflow: envelope } });

            const result = await gateway.storeWorkflow({ data: input, savedOn: EDITOR_SAVED_ON });

            expect(result).toEqual(envelope);
            const request = client.execute.mock.calls[0][0];
            expect(request.variables).toEqual({ data: input, savedOn: "2026-10-18T09:15:30.123Z" });
            expect(request.variables.data).toBe(input);
            expect(request.query).toContain("mutation");
            expect(request.query).toContain(
                "storeCmsEntryWorkflow(data: $data, savedOn: $savedOn)"
            );
            expect(request.query).toContain(EDITOR_WORKFLOW_FIELDS);
            expect(request.query).toContain(ERROR_FIELDS);
        });

        it("sends a null savedOn for a new workflow", async () => {
            client.execute.mockResolvedValue({
                cms: { storeCmsEntryWorkflow: { data: createEditorWorkflowDto(), error: null } }
            });

            await gateway.storeWorkflow({ data: input, savedOn: null });

            const request = client.execute.mock.calls[0][0];
            expect(request.variables).toEqual({ data: input, savedOn: null });
        });

        it("returns a conflict envelope as it is and does not throw (R204)", async () => {
            const envelope = {
                data: null,
                error: {
                    code: "Workflows/Workflow/Conflict",
                    message: "The workflow was changed.",
                    data: { savedOn: "2026-10-18T10:00:00.000Z" }
                }
            };
            client.execute.mockResolvedValue({ cms: { storeCmsEntryWorkflow: envelope } });

            const result = await gateway.storeWorkflow({ data: input, savedOn: EDITOR_SAVED_ON });

            expect(result).toEqual(envelope);
        });

        it("returns a validation envelope with the rule id as it is (R288)", async () => {
            const envelope = {
                data: null,
                error: {
                    code: "Workflows/Workflow/Validation",
                    message: "The target team is not one of the step's reviewing teams.",
                    data: {
                        stepId: "step-1",
                        field: "config.assignment.rules.target",
                        workflowId: null,
                        ruleId: "r-1"
                    }
                }
            };
            client.execute.mockResolvedValue({ cms: { storeCmsEntryWorkflow: envelope } });

            const result = await gateway.storeWorkflow({ data: input, savedOn: EDITOR_SAVED_ON });

            expect(result).toEqual(envelope);
            expect(result.error?.data).toMatchObject({ ruleId: "r-1" });
        });

        it("lets a transport failure pass as it is", async () => {
            const failure = new Error("Network down.");
            client.execute.mockRejectedValue(failure);

            await expect(
                gateway.storeWorkflow({ data: input, savedOn: EDITOR_SAVED_ON })
            ).rejects.toBe(failure);
        });
    });

    describe("inspectRouting", () => {
        it("sends the step config, the bare model id, the requester and the folder as variables", async () => {
            const envelope = { data: createRoutingInspectionDto(), error: null };
            client.execute.mockResolvedValue({ cms: { inspectCmsEntryRouting: envelope } });

            const result = await gateway.inspectRouting(inspectParams);

            expect(result).toEqual(envelope);
            expect(client.execute).toHaveBeenCalledTimes(1);
            const request = client.execute.mock.calls[0][0];
            expect(request.variables).toEqual({
                stepConfig: inspectParams.stepConfig,
                modelId: "article",
                requesterId: "user-1",
                folderId: "folder-1"
            });
            expect(request.query).toContain("query InspectCmsEntryRouting");
            expect(request.query).toContain("cms");
            expect(request.query).toContain(
                "inspectCmsEntryRouting(stepConfig: $stepConfig, modelId: $modelId, requesterId: $requesterId, folderId: $folderId)"
            );
            expect(request.query).toContain("$stepConfig: JSON!");
            expect(request.query).toContain("$modelId: ID!");
            expect(request.query).toContain("$requesterId: ID!");
            expect(request.query).toContain("$folderId: ID");
            expect(request.query).toContain(EDITOR_ROUTING_INSPECTION_FIELDS);
            expect(request.query).toContain(ERROR_FIELDS);
        });

        it("sends a null folder as the root", async () => {
            client.execute.mockResolvedValue({
                cms: { inspectCmsEntryRouting: { data: createRoutingInspectionDto(), error: null } }
            });

            await gateway.inspectRouting({ ...inspectParams, folderId: null });

            const request = client.execute.mock.calls[0][0];
            expect(request.variables.folderId).toBeNull();
        });

        it("selects every field of the extended inspection (R289)", async () => {
            client.execute.mockResolvedValue({
                cms: { inspectCmsEntryRouting: { data: createRoutingInspectionDto(), error: null } }
            });

            await gateway.inspectRouting(inspectParams);

            const query: string = client.execute.mock.calls[0][0].query;
            expect(query).toMatch(/narrowedTeamId\s+candidateIds\s+candidateCount/);
            expect(query).toMatch(/trace\s*\{\s*ruleId\s+outcome\s+reason\s+failedConditions\s*\}/);
            expect(query).toMatch(/skipped\s*\{\s*userId\s+displayName\s+reason\s*\}/);
        });

        it("returns a validation error of a rule as an envelope and does not throw (R204)", async () => {
            const error = {
                code: "Workflows/Workflow/Validation",
                message: "The target user is not a member of the step's teams.",
                data: {
                    stepId: "step-1",
                    field: "config.assignment.rules.target",
                    ruleId: "rule-1",
                    workflowId: null
                }
            };
            client.execute.mockResolvedValue({
                cms: { inspectCmsEntryRouting: { data: null, error } }
            });

            const result = await gateway.inspectRouting(inspectParams);

            expect(result).toEqual({ data: null, error });
        });

        it("lets a transport failure pass as it is", async () => {
            const failure = new Error("Network down.");
            client.execute.mockRejectedValue(failure);

            await expect(gateway.inspectRouting(inspectParams)).rejects.toBe(failure);
        });
    });

    describe("listFolders (R292)", () => {
        it("asks for the folders of the model's type, root excluded, and answers the title paths", async () => {
            listFoldersExecute.mockResolvedValue([
                RootFolder.create(),
                createFolder("folder-a", "Campaigns", ROOT_FOLDER),
                createFolder("folder-b", "Spring", "folder-a"),
                createFolder("folder-c", "Press", ROOT_FOLDER)
            ]);

            const result = await gateway.listFolders({ modelId: "article" });

            expect(listFoldersExecute).toHaveBeenCalledTimes(1);
            expect(listFoldersExecute).toHaveBeenCalledWith("cms:article");
            expect(result).toEqual({
                data: [
                    { id: "folder-a", path: "/Campaigns" },
                    { id: "folder-b", path: "/Campaigns/Spring" },
                    { id: "folder-c", path: "/Press" }
                ],
                error: null
            });
        });

        it("asks for the folders of the model it is given each time", async () => {
            listFoldersExecute.mockResolvedValue([RootFolder.create()]);

            await gateway.listFolders({ modelId: "article" });
            await gateway.listFolders({ modelId: "author" });

            expect(listFoldersExecute.mock.calls).toEqual([["cms:article"], ["cms:author"]]);
        });

        it("passes a permission-filtered list through: a child of a hidden folder starts at its own title", async () => {
            listFoldersExecute.mockResolvedValue([
                RootFolder.create(),
                createFolder("folder-b", "Spring", "folder-hidden")
            ]);

            const result = await gateway.listFolders({ modelId: "article" });

            expect(result.data).toEqual([{ id: "folder-b", path: "/Spring" }]);
        });

        it("lists nothing and sends no request without a model", async () => {
            const result = await gateway.listFolders({ modelId: null });

            expect(result).toEqual({ data: [], error: null });
            expect(listFoldersExecute).not.toHaveBeenCalled();
        });

        it("rejects when the folders cannot be loaded", async () => {
            const failure = new Error("Could not fetch folders");
            listFoldersExecute.mockRejectedValue(failure);

            await expect(gateway.listFolders({ modelId: "article" })).rejects.toBe(failure);
        });
    });

    describe("folderExists", () => {
        it("sends the folder id and the folder type as variables", async () => {
            const envelope = { data: true, error: null };
            client.execute.mockResolvedValue({ cms: { cmsEntryFolderExists: envelope } });

            const result = await gateway.folderExists(folderParams);

            expect(result).toEqual(envelope);
            const request = client.execute.mock.calls[0][0];
            expect(request.variables).toEqual({ id: "folder-1", type: "cms:article" });
            expect(request.query).toContain("query CmsEntryFolderExists");
            expect(request.query).toContain("cmsEntryFolderExists(id: $id, type: $type)");
            expect(request.query).toContain("$id: ID!");
            expect(request.query).toContain("$type: String!");
            expect(request.query).toContain(ERROR_FIELDS);
        });

        it("returns false as an answer, not an error", async () => {
            const envelope = { data: false, error: null };
            client.execute.mockResolvedValue({ cms: { cmsEntryFolderExists: envelope } });

            const result = await gateway.folderExists(folderParams);

            expect(result).toEqual({ data: false, error: null });
        });

        it("returns a server error as an envelope and does not throw (R204)", async () => {
            const error = { code: "Workflows/Workflow/NotAuthorized", message: "No.", data: null };
            client.execute.mockResolvedValue({
                cms: { cmsEntryFolderExists: { data: null, error } }
            });

            const result = await gateway.folderExists(folderParams);

            expect(result).toEqual({ data: null, error });
        });

        it("lets a transport failure pass as it is", async () => {
            const failure = new Error("Network down.");
            client.execute.mockRejectedValue(failure);

            await expect(gateway.folderExists(folderParams)).rejects.toBe(failure);
        });
    });

    describe("deleteWorkflow", () => {
        it("deletes the workflow by id and returns the envelope as it is", async () => {
            const envelope = { data: createEditorWorkflowDto(), error: null };
            client.execute.mockResolvedValue({ cms: { deleteCmsEntryWorkflow: envelope } });

            const result = await gateway.deleteWorkflow("workflow-1");

            expect(result).toEqual(envelope);
            const request = client.execute.mock.calls[0][0];
            expect(request.variables).toEqual({ id: "workflow-1" });
            expect(request.query).toContain("mutation");
            expect(request.query).toContain("deleteCmsEntryWorkflow(id: $id)");
            expect(request.query).toContain(EDITOR_WORKFLOW_FIELDS);
        });

        it("returns a blocked delete envelope as it is", async () => {
            const envelope = {
                data: null,
                error: {
                    code: "Workflows/Workflow/HasActiveReviews",
                    message: "In use.",
                    data: { count: 2, reviews: [] }
                }
            };
            client.execute.mockResolvedValue({ cms: { deleteCmsEntryWorkflow: envelope } });

            expect(await gateway.deleteWorkflow("workflow-1")).toEqual(envelope);
        });
    });
});
