import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import { StoreWorkflowUseCase } from "@webiny/workflows/api/features/workflow/StoreWorkflow/index.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { type UserContextParams } from "~tests/api/__helpers/userContext.js";
import { createPage } from "~tests/api/__helpers/pages.js";
import { expectOk } from "~tests/api/__helpers/pages.js";
import { createWbWorkflowValues } from "~tests/api/__helpers/engine.js";
import { requestPageReview } from "~tests/api/__helpers/engine.js";
import { storeWbWorkflow } from "~tests/api/__helpers/engine.js";
import { WB_ADMIN_ACTOR } from "~tests/api/__helpers/engine.js";
import { ARTICLE_NAMESPACE } from "~tests/api/__helpers/cmsModel.js";
import { EDITOR } from "~tests/api/__helpers/identities.js";
import { NOBODY } from "~tests/api/__helpers/identities.js";
import { READER } from "~tests/api/__helpers/identities.js";
import { toActor } from "~tests/api/__helpers/identities.js";
import { WB_READER } from "~tests/api/__helpers/identities.js";
import { WORKFLOWS_EDITOR } from "~tests/api/__helpers/identities.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { RecordingEventPublisher } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { recordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { mismatchedTargetRevisions } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { scriptTargetReads } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { targetBatchReads } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { targetReads } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { throwingTargetRevisions } from "~tests/api/__helpers/ScriptedWbPageTargetReads.js";
import { throwOnWorkflowsPermissions } from "~tests/api/__helpers/ThrowingWorkflowsPermissions.js";
import { failListWorkflows } from "~tests/api/__helpers/FailingListWorkflows.js";
import { failGetWorkflow } from "~tests/api/__helpers/FailingGetWorkflow.js";
import { StoreWebsiteBuilderPageWorkflowUseCase } from "~/api/features/wrappers/StoreWebsiteBuilderPageWorkflow/index.js";
import { DeleteWebsiteBuilderPageWorkflowUseCase } from "~/api/features/wrappers/DeleteWebsiteBuilderPageWorkflow/index.js";
import { ListWebsiteBuilderPageWorkflowsUseCase } from "~/api/features/wrappers/ListWebsiteBuilderPageWorkflows/index.js";
import { GetWebsiteBuilderPageWorkflowUseCase } from "~/api/features/wrappers/GetWebsiteBuilderPageWorkflow/index.js";
import type { WorkflowHasActiveReviewsErrorData } from "@webiny/workflows/shared/workflow/errors.js";

const createEditorContext = () => {
    return createUserContext({ identity: EDITOR, permissions: [WORKFLOWS_EDITOR, ...WB_READER] });
};

const createRecordingEditorContext = () => {
    recordedEvents.length = 0;
    return createUserContext({
        identity: EDITOR,
        permissions: [WORKFLOWS_EDITOR, ...WB_READER],
        legacyPlugins: [
            (container: Container) => {
                container.registerDecorator(RecordingEventPublisher);
            }
        ]
    });
};

const createReaderContext = () => {
    return createUserContext({ identity: READER, permissions: WB_READER });
};

const createCountingContext = (params: UserContextParams) => {
    return createUserContext({
        ...params,
        legacyPlugins: [countEngineCalls, ...(params.legacyPlugins ?? [])]
    });
};

const store = (context: CmsContext, workflow = createWbWorkflowValues(), savedOn?: string) => {
    return context.container
        .resolve(StoreWebsiteBuilderPageWorkflowUseCase)
        .execute({ workflow, savedOn });
};

const remove = (context: CmsContext, id: string) => {
    return context.container.resolve(DeleteWebsiteBuilderPageWorkflowUseCase).execute({ id });
};

const list = (context: CmsContext) => {
    return context.container.resolve(ListWebsiteBuilderPageWorkflowsUseCase).execute();
};

const get = (context: CmsContext, id: string) => {
    return context.container.resolve(GetWebsiteBuilderPageWorkflowUseCase).execute({ id });
};

const storeCmsWorkflow = async (context: CmsContext) => {
    return expectOk(
        await context.container.resolve(StoreWorkflowUseCase).execute({
            workflow: {
                ...createWbWorkflowValues(),
                id: "cms-workflow",
                name: "Articles review",
                models: [ARTICLE_NAMESPACE]
            },
            actor: WB_ADMIN_ACTOR
        })
    );
};

describe("WB workflow wrappers", () => {
    beforeEach(() => {
        engineCalls.length = 0;
        targetReads.length = 0;
        targetBatchReads.length = 0;
    });

    afterEach(() => {
        folderLevels.clear();
        throwingTargetRevisions.clear();
        mismatchedTargetRevisions.clear();
    });

    it("stores a pages workflow for an editor and passes savedOn through", async () => {
        const editor = await createEditorContext();

        const created = expectOk(await store(editor));
        const stale = await store(
            editor,
            { ...createWbWorkflowValues(), name: "Changed" },
            "2000-01-01T00:00:00.000Z"
        );
        const updated = await store(
            editor,
            { ...createWbWorkflowValues(), name: "Changed" },
            created.savedOn
        );

        expect(created.savedBy.id).toBe(EDITOR.id);
        expect(stale.error.code).toBe("Workflows/Workflow/Conflict");
        expect(updated.isOk()).toBe(true);
    });

    it("passes the caller as the actor of the store and delete events", async () => {
        const editor = await createRecordingEditorContext();

        const created = expectOk(await store(editor));
        expectOk(
            await store(editor, { ...createWbWorkflowValues(), name: "Changed" }, created.savedOn)
        );
        expectOk(await remove(editor, created.id));

        const actors = recordedEvents
            .filter(event => event.eventType.startsWith("Workflows/Workflow/"))
            .map(event => [event.eventType, event.payload.actor]);
        const actor = toActor(EDITOR);
        expect(actors).toEqual([
            ["Workflows/Workflow/BeforeCreate", actor],
            ["Workflows/Workflow/AfterCreate", actor],
            ["Workflows/Workflow/BeforeUpdate", actor],
            ["Workflows/Workflow/AfterUpdate", actor],
            ["Workflows/Workflow/BeforeDelete", actor],
            ["Workflows/Workflow/AfterDelete", actor]
        ]);
    });

    it("refuses to store or delete a workflow without editor, before the engine", async () => {
        await storeWbWorkflow(await createUserContext());
        const reader = await createCountingContext({ identity: READER, permissions: WB_READER });
        engineCalls.length = 0;

        const stored = await store(reader);
        const deleted = await remove(reader, "wb-workflow");

        expect(stored.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(stored.error.data).toEqual({ action: "manage workflows" });
        expect(deleted.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(engineCalls).toEqual([]);
    });

    it("fails store and delete with a persistence error when the permission check throws", async () => {
        await storeWbWorkflow(await createUserContext());
        const editor = await createCountingContext({
            identity: EDITOR,
            permissions: [WORKFLOWS_EDITOR, ...WB_READER],
            legacyPlugins: [throwOnWorkflowsPermissions]
        });
        engineCalls.length = 0;

        const stored = await store(editor);
        const deleted = await remove(editor, "wb-workflow");

        expect(stored.error.code).toBe("Workflows/Workflow/PersistenceError");
        expect(deleted.error.code).toBe("Workflows/Workflow/PersistenceError");
        expect(engineCalls).toEqual([]);
    });

    it("fails list and get with a persistence error when the engine fails", async () => {
        await storeWbWorkflow(await createUserContext());
        const failingList = await createUserContext({
            identity: READER,
            permissions: WB_READER,
            legacyPlugins: [failListWorkflows]
        });
        const failingGet = await createUserContext({
            identity: READER,
            permissions: WB_READER,
            legacyPlugins: [failGetWorkflow]
        });

        const listed = await list(failingList);
        const got = await get(failingGet, "wb-workflow");

        expect(listed.error.code).toBe("Workflows/Workflow/PersistenceError");
        expect(got.error.code).toBe("Workflows/Workflow/PersistenceError");
    });

    it("returns the lookup failure of the store pre-check, without storing", async () => {
        const editor = await createCountingContext({
            identity: EDITOR,
            permissions: [WORKFLOWS_EDITOR, ...WB_READER],
            legacyPlugins: [failGetWorkflow]
        });
        engineCalls.length = 0;

        const result = await store(editor);

        expect(result.error.code).toBe("Workflows/Workflow/PersistenceError");
        expect(engineCalls).not.toContain("StoreWorkflow");
        const stored = await get(await createEditorContext(), "wb-workflow");
        expect(stored.error.code).toBe("Workflows/Workflow/NotFound");
    });

    it.each([
        ["store", (context: CmsContext) => store(context)],
        ["delete", (context: CmsContext) => remove(context, "wb-workflow")],
        ["list", (context: CmsContext) => list(context)],
        ["get", (context: CmsContext) => get(context, "wb-workflow")]
    ])("refuses an anonymous identity for %s, before the engine", async (_name, act) => {
        const anonymous = await createCountingContext({ identity: null, permissions: [] });

        const result = await act(anonymous);

        expect(result.error.code).toBe("Security/Identity/NotAuthenticated");
        expect(engineCalls).toEqual([]);
    });

    it("binds Website Builder workflows to pages only", async () => {
        const editor = await createEditorContext();

        const result = await store(editor, {
            ...createWbWorkflowValues(),
            models: [ARTICLE_NAMESPACE]
        });

        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.message).toBe(
            'A Website Builder workflow can only be bound to pages ("wb.page").'
        );
        expect(result.error.data).toEqual({
            stepId: null,
            field: "models",
            workflowId: null,
            ruleId: null
        });
    });

    it("does not rebind a Headless CMS workflow", async () => {
        const admin = await createUserContext();
        const cms = await storeCmsWorkflow(admin);
        const editor = await createEditorContext();

        const result = await store(editor, { ...createWbWorkflowValues(), id: "cms-workflow" });

        expect(result.error.code).toBe("Workflows/Workflow/NotFound");
        const stored = expectOk(
            await admin.container.resolve(GetWorkflowUseCase).execute({ id: "cms-workflow" })
        );
        expect(stored).toEqual(cms);
    });

    it("lists and gets Website Builder workflows only", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        await storeCmsWorkflow(admin);
        const reader = await createReaderContext();

        const listed = expectOk(await list(reader));
        const wb = await get(reader, "wb-workflow");
        const cms = await get(reader, "cms-workflow");

        expect(listed.map(workflow => workflow.id)).toEqual(["wb-workflow"]);
        expect(wb.isOk()).toBe(true);
        expect(cms.error.code).toBe("Workflows/Workflow/NotFound");
    });

    it("refuses to list or get pages workflows without page read or workflow editor", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        const nobody = await createUserContext({ identity: NOBODY, permissions: [] });
        const workflowsEditor = await createUserContext({
            identity: EDITOR,
            permissions: [WORKFLOWS_EDITOR]
        });

        const listed = await list(nobody);
        const got = await get(nobody, "wb-workflow");

        expect(listed.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(got.error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(expectOk(await list(workflowsEditor)).map(workflow => workflow.id)).toEqual([
            "wb-workflow"
        ]);
    });

    it("deletes a pages workflow for an editor and not another app's", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        await storeCmsWorkflow(admin);
        const editor = await createEditorContext();

        const deleted = await remove(editor, "wb-workflow");
        const cms = await remove(editor, "cms-workflow");

        expect(deleted.isOk()).toBe(true);
        expect(cms.error.code).toBe("Workflows/Workflow/NotFound");
        const stored = expectOk(
            await admin.container.resolve(GetWorkflowUseCase).execute({ id: "cms-workflow" })
        );
        expect(stored.models).toEqual([ARTICLE_NAMESPACE]);
    });

    it("lists at most five readable blocking reviews and keeps the exact count", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        const lockedRevisionIds: string[] = [];
        for (let i = 1; i <= 6; i++) {
            const locked = await createPage(admin, {
                title: `Locked ${i}`,
                folderId: "folder-locked"
            });
            lockedRevisionIds.push(locked.id);
            await requestPageReview(admin, locked);
            await requestPageReview(admin, await createPage(admin, { title: `Open ${i}` }));
        }
        folderLevels.set("folder-locked", new Map([[EDITOR.id, "no-access"]]));
        const editor = await createEditorContext();

        const blocked = await remove(editor, "wb-workflow");

        expect(blocked.error.code).toBe("Workflows/Workflow/HasActiveReviews");
        const data = blocked.error.data as WorkflowHasActiveReviewsErrorData;
        expect(data.count).toBe(12);
        expect(data.reviews).toHaveLength(5);
        expect(
            data.reviews.some(review => lockedRevisionIds.includes(review.targetRevisionId))
        ).toBe(false);
    });

    it("checks at most 50 blocking reviews for readability and keeps the exact count", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        for (let i = 1; i <= 55; i++) {
            const locked = await createPage(admin, {
                title: `Locked ${i}`,
                folderId: "folder-locked"
            });
            await requestPageReview(admin, locked);
        }
        folderLevels.set("folder-locked", new Map([[EDITOR.id, "no-access"]]));
        const editor = await createUserContext({
            identity: EDITOR,
            permissions: [WORKFLOWS_EDITOR, ...WB_READER],
            legacyPlugins: [scriptTargetReads]
        });

        const blocked = await remove(editor, "wb-workflow");

        const data = blocked.error.data as WorkflowHasActiveReviewsErrorData;
        expect(blocked.error.code).toBe("Workflows/Workflow/HasActiveReviews");
        expect(data.count).toBe(55);
        expect(data.reviews).toEqual([]);
        expect(targetReads).toHaveLength(50);
        expect(targetBatchReads).toHaveLength(1);
    }, 120_000);

    it("counts every blocking review as unreadable when the batch target read throws", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        const broken = await createPage(admin, { title: "Broken" });
        const open = await createPage(admin, { title: "Open" });
        await requestPageReview(admin, broken);
        await requestPageReview(admin, open);
        throwingTargetRevisions.add(broken.id);
        const editor = await createUserContext({
            identity: EDITOR,
            permissions: [WORKFLOWS_EDITOR, ...WB_READER],
            legacyPlugins: [scriptTargetReads]
        });

        const blocked = await remove(editor, "wb-workflow");

        const data = blocked.error.data as WorkflowHasActiveReviewsErrorData;
        expect(blocked.error.code).toBe("Workflows/Workflow/HasActiveReviews");
        expect(data.count).toBe(2);
        expect(data.reviews).toEqual([]);
        expect(targetBatchReads).toHaveLength(1);
        expect([...targetBatchReads[0]].sort()).toEqual([broken.id, open.id].sort());
        expect(targetReads).toHaveLength(2);
    });

    it("counts a blocking review whose target is another page's revision as unreadable", async () => {
        const admin = await createUserContext();
        await storeWbWorkflow(admin);
        const mismatched = await createPage(admin, { title: "Mismatched" });
        const open = await createPage(admin, { title: "Open" });
        await requestPageReview(admin, mismatched);
        await requestPageReview(admin, open);
        mismatchedTargetRevisions.add(mismatched.id);
        const editor = await createUserContext({
            identity: EDITOR,
            permissions: [WORKFLOWS_EDITOR, ...WB_READER],
            legacyPlugins: [scriptTargetReads]
        });

        const blocked = await remove(editor, "wb-workflow");

        const data = blocked.error.data as WorkflowHasActiveReviewsErrorData;
        expect(blocked.error.code).toBe("Workflows/Workflow/HasActiveReviews");
        expect(data.count).toBe(2);
        expect(data.reviews.map(review => review.targetRevisionId)).toEqual([open.id]);
    });
});
