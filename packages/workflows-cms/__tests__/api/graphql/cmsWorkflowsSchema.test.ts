import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import { createWorkflowValues } from "~tests/api/__workflows/workflow.js";
import { createWorkflowValuesWithAssignment } from "~tests/api/__workflows/workflow.js";
import { storeWorkflow } from "~tests/api/__workflows/workflow.js";
import { createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { createModelEntry } from "~tests/api/__helpers/entries.js";
import { expectOk } from "~tests/api/__helpers/entries.js";
import { requestEntryReview } from "~tests/api/__helpers/engine.js";
import { STEP_ID } from "~tests/api/__helpers/engine.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createWbReview } from "~tests/api/__helpers/wbReview.js";
import { SKIP_RECORD_REASON } from "~tests/api/__helpers/seeds.js";
import { seedAssignmentRecords } from "~tests/api/__helpers/seeds.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { EDITOR } from "~tests/api/__helpers/identities.js";
import { OTHER_REVIEWER } from "~tests/api/__helpers/identities.js";
import { READER } from "~tests/api/__helpers/identities.js";
import { REQUESTER } from "~tests/api/__helpers/identities.js";
import { REVIEW_TEAM } from "~tests/api/__helpers/identities.js";
import { REVIEWER } from "~tests/api/__helpers/identities.js";
import { CMS_READER } from "~tests/api/__helpers/permissions.js";
import { CMS_WRITER } from "~tests/api/__helpers/permissions.js";
import { WORKFLOWS_EDITOR } from "~tests/api/__helpers/permissions.js";
import { registerTestUsers } from "~tests/api/__helpers/FakeListUsers.js";
import { createGraphQLClient } from "~tests/api/__helpers/graphql.js";
import { type GraphQLClient } from "~tests/api/__helpers/graphql.js";
import { countEngineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { engineCalls } from "~tests/api/__helpers/CountingEngineCalls.js";
import { RecordingEventPublisher } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { recordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { createExtraModelPlugins } from "~tests/api/__cms/extraModels.js";

const ERROR = "error { code message data }";
const META = "meta { cursor hasMoreItems }";
const WORKFLOW = "id name models savedOn";
const REVIEW = "id title model targetId targetRevisionId state currentStepState currentOwnerId";

const LIST_WORKFLOWS = `
    query ListWorkflows {
        cms {
            listCmsEntryWorkflows {
                data { ${WORKFLOW} }
                ${META}
                ${ERROR}
            }
        }
    }
`;

const GET_WORKFLOW = `
    query GetWorkflow($id: ID!) {
        cms {
            getCmsEntryWorkflow(id: $id) {
                data { ${WORKFLOW} }
                ${ERROR}
            }
        }
    }
`;

const GET_WORKFLOW_STEPS = `
    query GetWorkflowSteps($id: ID!) {
        cms {
            getCmsEntryWorkflow(id: $id) {
                data { id steps { type config candidateTeams { id } } }
                ${ERROR}
            }
        }
    }
`;

const LIST_WORKFLOW_STEPS = `
    query ListWorkflowSteps {
        cms {
            listCmsEntryWorkflows {
                data { id steps { type config candidateTeams { id } } }
                ${ERROR}
            }
        }
    }
`;

const STORE_WORKFLOW = `
    mutation StoreWorkflow($data: WorkflowsWorkflowInput!, $savedOn: String) {
        cms {
            storeCmsEntryWorkflow(data: $data, savedOn: $savedOn) {
                data { ${WORKFLOW} }
                ${ERROR}
            }
        }
    }
`;

const DELETE_WORKFLOW = `
    mutation DeleteWorkflow($id: ID!) {
        cms {
            deleteCmsEntryWorkflow(id: $id) {
                data { ${WORKFLOW} }
                ${ERROR}
            }
        }
    }
`;

const GET_REVIEW = `
    query GetReview($id: ID!) {
        workflows {
            getReview(id: $id) {
                data {
                    review {
                        ${REVIEW}
                        steps { id description assignments { kind source userId reason } }
                    }
                    flags { canStart canCancel }
                }
                ${ERROR}
            }
        }
    }
`;

const GET_TARGET_REVIEW = `
    query GetTargetReview($modelId: ID!, $revisionId: ID!) {
        cms {
            getCmsEntryTargetReview(modelId: $modelId, revisionId: $revisionId) {
                data {
                    review {
                        ${REVIEW}
                        steps { id description assignments { kind source userId reason } }
                    }
                    flags { canStart canCancel }
                }
                ${ERROR}
            }
        }
    }
`;

const LIST_REVIEWS = `
    query ListReviews(
        $scope: WorkflowsReviewListScope!
        $where: CmsEntryReviewListWhere
        $sort: WorkflowsReviewListSort
        $limit: Int
        $after: String
    ) {
        cms {
            listCmsEntryReviews(
                scope: $scope
                where: $where
                sort: $sort
                limit: $limit
                after: $after
            ) {
                data {
                    review { ${REVIEW} }
                    flags { canStart canCancel }
                }
                ${META}
                ${ERROR}
            }
        }
    }
`;

const LIST_MODELS = `
    query ListModels($search: String, $limit: Int, $after: String) {
        cms {
            listCmsEntryWorkflowModels(search: $search, limit: $limit, after: $after) {
                data { model modelId name workflow { id name stepCount } }
                ${META}
                ${ERROR}
            }
        }
    }
`;

const REQUEST_REVIEW = `
    mutation RequestReview(
        $modelId: ID!
        $revisionId: ID!
        $picks: [WorkflowsReviewPickInput!]
    ) {
        cms {
            requestCmsEntryReview(
                modelId: $modelId
                revisionId: $revisionId
                picks: $picks
            ) {
                data { ${REVIEW} }
                ${ERROR}
            }
        }
    }
`;

const START_STEP = `
    mutation StartStep($reviewId: ID!, $stepId: ID!) {
        workflows {
            startReviewStep(reviewId: $reviewId, stepId: $stepId) {
                data { ${REVIEW} }
                ${ERROR}
            }
        }
    }
`;

const TAKE_OVER_STEP = `
    mutation TakeOverStep($reviewId: ID!, $stepId: ID!, $notifyPreviousOwner: Boolean) {
        workflows {
            takeOverReviewStep(
                reviewId: $reviewId
                stepId: $stepId
                notifyPreviousOwner: $notifyPreviousOwner
            ) {
                data { ${REVIEW} }
                ${ERROR}
            }
        }
    }
`;

const APPROVE_STEP = `
    mutation ApproveStep($reviewId: ID!, $stepId: ID!, $comment: String) {
        workflows {
            approveReviewStep(reviewId: $reviewId, stepId: $stepId, comment: $comment) {
                data { ${REVIEW} }
                ${ERROR}
            }
        }
    }
`;

const REJECT_STEP = `
    mutation RejectStep($reviewId: ID!, $stepId: ID!, $comment: String) {
        workflows {
            rejectReviewStep(reviewId: $reviewId, stepId: $stepId, comment: $comment) {
                data { ${REVIEW} }
                ${ERROR}
            }
        }
    }
`;

const CANCEL_REVIEW = `
    mutation CancelReview($reviewId: ID!) {
        workflows {
            cancelReview(reviewId: $reviewId) {
                data { ${REVIEW} }
                ${ERROR}
            }
        }
    }
`;

const CANCEL_REVIEWS_FOR_DELETE = `
    mutation CancelReviewsForDelete(
        $modelId: ID!
        $entryId: ID!
        $revisionId: ID
        $action: WorkflowsReviewsForDeleteAction!
    ) {
        cms {
            cancelCmsEntryReviewsForDelete(
                modelId: $modelId
                entryId: $entryId
                revisionId: $revisionId
                action: $action
            ) {
                data { ${REVIEW} }
                ${ERROR}
            }
        }
    }
`;

const EDITOR_PERMISSIONS = [WORKFLOWS_EDITOR, ...CMS_READER];

const run = async (client: GraphQLClient, query: string, variables?: Record<string, unknown>) => {
    const body = await client(query, variables);
    expect(body.errors).toBeUndefined();
    return { ...body.data.cms, ...body.data.workflows };
};

const createScenario = async () => {
    const admin = await createUserContext();
    expectOk(await storeWorkflow(admin));
    const entry = await createAuthorEntry(admin, { name: "Ann" });
    const unreviewedEntry = await createAuthorEntry(admin, { name: "Bob" });
    const lockedEntry = await createAuthorEntry(admin, {
        name: "Locked",
        folderId: "folder-locked"
    });
    const review = await requestEntryReview(admin, entry);
    const lockedReview = await requestEntryReview(admin, lockedEntry);
    return { admin, entry, unreviewedEntry, lockedEntry, review, lockedReview };
};

describe("CMS workflows GraphQL", () => {
    beforeEach(() => {
        engineCalls.length = 0;
    });

    afterEach(() => {
        folderLevels.clear();
    });

    it("stores, reads, lists and deletes a workflow as an editor", async () => {
        await createUserContext();
        const editor = createGraphQLClient({ identity: EDITOR, permissions: EDITOR_PERMISSIONS });

        const stored = await run(editor, STORE_WORKFLOW, { data: createWorkflowValues() });
        const updated = await run(editor, STORE_WORKFLOW, {
            data: { ...createWorkflowValues(), name: "Renamed" },
            savedOn: stored.storeCmsEntryWorkflow.data.savedOn
        });
        const read = await run(editor, GET_WORKFLOW, { id: "workflow-1" });
        const listed = await run(editor, LIST_WORKFLOWS);
        const deleted = await run(editor, DELETE_WORKFLOW, { id: "workflow-1" });
        const afterDelete = await run(editor, GET_WORKFLOW, { id: "workflow-1" });

        expect(stored.storeCmsEntryWorkflow.error).toBeNull();
        expect(stored.storeCmsEntryWorkflow.data).toMatchObject({
            id: "workflow-1",
            name: "Test Workflow",
            models: ["cms.author"]
        });
        expect(updated.storeCmsEntryWorkflow.data.name).toBe("Renamed");
        expect(read.getCmsEntryWorkflow.data.name).toBe("Renamed");
        expect(listed.listCmsEntryWorkflows.data.map((row: { id: string }) => row.id)).toEqual([
            "workflow-1"
        ]);
        expect(listed.listCmsEntryWorkflows.meta).toEqual({ cursor: null, hasMoreItems: false });
        expect(deleted.deleteCmsEntryWorkflow.data.id).toBe("workflow-1");
        expect(afterDelete.getCmsEntryWorkflow.error.code).toBe("Workflows/Workflow/NotFound");
    });

    it("gives a content reader the workflow without routing rules", async () => {
        await createUserContext();
        const editor = createGraphQLClient({
            identity: EDITOR,
            permissions: EDITOR_PERMISSIONS,
            legacyPlugins: [registerTestUsers]
        });
        const reader = createGraphQLClient({ identity: READER, permissions: CMS_READER });
        const rule = {
            id: "rule-1",
            conditions: { requesterUserId: "user-1" },
            target: { type: "user" as const, id: REVIEWER.id }
        };
        const values = createWorkflowValuesWithAssignment({
            strategy: "roundRobin",
            allowManualPick: true,
            rules: [rule]
        });
        values.steps[0].config = {
            teams: [REVIEW_TEAM],
            assignment: { strategy: "roundRobin", allowManualPick: true, rules: [rule] }
        };
        const stored = await run(editor, STORE_WORKFLOW, { data: values });

        expect(stored.storeCmsEntryWorkflow.error).toBeNull();

        const editorRead = await run(editor, GET_WORKFLOW_STEPS, { id: "workflow-1" });
        const readerRead = await run(reader, GET_WORKFLOW_STEPS, { id: "workflow-1" });
        const readerList = await run(reader, LIST_WORKFLOW_STEPS);

        const editorStep = editorRead.getCmsEntryWorkflow.data.steps[0];
        const readerStep = readerRead.getCmsEntryWorkflow.data.steps[0];
        expect(editorStep.config.assignment.rules).toEqual([rule]);
        expect(readerStep.config).toEqual({
            teams: [REVIEW_TEAM],
            assignment: { strategy: "roundRobin", allowManualPick: true, rules: [] }
        });
        expect(readerStep.candidateTeams).toEqual(editorStep.candidateTeams);
        expect(readerList.listCmsEntryWorkflows.data[0].steps[0]).toEqual(readerStep);
    });

    it("returns the workflow errors with code and data", async () => {
        await createUserContext();
        const editor = createGraphQLClient({ identity: EDITOR, permissions: EDITOR_PERMISSIONS });
        const reader = createGraphQLClient({ identity: READER, permissions: CMS_READER });

        const refused = await run(reader, STORE_WORKFLOW, { data: createWorkflowValues() });
        const missing = await run(editor, GET_WORKFLOW, { id: "missing-workflow" });
        await run(editor, STORE_WORKFLOW, { data: createWorkflowValues() });
        const stale = await run(editor, STORE_WORKFLOW, {
            data: createWorkflowValues(),
            savedOn: "2000-01-01T00:00:00.000Z"
        });

        expect(refused.storeCmsEntryWorkflow).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to manage workflows.",
                data: { action: "manage workflows" }
            }
        });
        expect(missing.getCmsEntryWorkflow.data).toBeNull();
        expect(missing.getCmsEntryWorkflow.error).toMatchObject({
            code: "Workflows/Workflow/NotFound",
            data: { id: "missing-workflow" }
        });
        expect(stale.storeCmsEntryWorkflow.error.code).toBe("Workflows/Workflow/Conflict");
        expect(stale.storeCmsEntryWorkflow.error.data).toEqual(
            expect.objectContaining({ savedOn: expect.any(String) })
        );
    });

    it("requests a review from the model id and the revision id, titled with the entry title", async () => {
        const { unreviewedEntry } = await createScenario();
        const requester = createGraphQLClient({ identity: REQUESTER, permissions: CMS_WRITER });

        const result = await run(requester, REQUEST_REVIEW, {
            modelId: "author",
            revisionId: unreviewedEntry.id
        });

        expect(result.requestCmsEntryReview.error).toBeNull();
        expect(result.requestCmsEntryReview.data).toMatchObject({
            title: "Bob",
            model: "cms.author",
            targetId: unreviewedEntry.entryId,
            targetRevisionId: unreviewedEntry.id,
            state: "inProgress"
        });
    });

    it("returns the request authorization error", async () => {
        const { unreviewedEntry } = await createScenario();
        const reader = createGraphQLClient({ identity: READER, permissions: CMS_READER });

        const refused = await run(reader, REQUEST_REVIEW, {
            modelId: "author",
            revisionId: unreviewedEntry.id
        });

        expect(refused.requestCmsEntryReview.error).toEqual({
            code: "Workflows/Workflow/NotAuthorized",
            message: "You are not allowed to request a review.",
            data: { action: "request a review" }
        });
    });

    it("reads a review by id and by revision with the viewer's flags", async () => {
        const { entry, unreviewedEntry, review } = await createScenario();
        const reviewer = createGraphQLClient({ identity: REVIEWER, permissions: CMS_READER });

        const byId = await run(reviewer, GET_REVIEW, { id: review.id });
        const byRevision = await run(reviewer, GET_TARGET_REVIEW, {
            modelId: "author",
            revisionId: entry.id
        });
        const none = await run(reviewer, GET_TARGET_REVIEW, {
            modelId: "author",
            revisionId: unreviewedEntry.id
        });

        expect(byId.getReview.data.review.id).toBe(review.id);
        expect(byId.getReview.data.review.steps[0].description).toBe("This is step 1");
        expect(byId.getReview.data.flags).toEqual({ canStart: true, canCancel: false });
        expect(byRevision.getCmsEntryTargetReview.data.review.id).toBe(review.id);
        expect(none.getCmsEntryTargetReview).toEqual({ data: null, error: null });
    });

    it("reads the same review by id and by revision, assignments included", async () => {
        const { admin, entry, review } = await createScenario();
        await seedAssignmentRecords(admin, review);
        const editor = createGraphQLClient({ identity: EDITOR, permissions: EDITOR_PERMISSIONS });

        const byId = await run(editor, GET_REVIEW, { id: review.id });
        const byRevision = await run(editor, GET_TARGET_REVIEW, {
            modelId: "author",
            revisionId: entry.id
        });

        expect(byRevision.getCmsEntryTargetReview.error).toBeNull();
        expect(byRevision.getCmsEntryTargetReview.data.review.steps[0].assignments).toEqual([
            {
                kind: "skip",
                source: "roundRobin",
                userId: REQUESTER.id,
                reason: SKIP_RECORD_REASON
            },
            { kind: "outcome", source: "pool", userId: null, reason: null }
        ]);
        expect(byRevision.getCmsEntryTargetReview.data).toEqual(byId.getReview.data);
    });

    it("returns the target review refusal with code and data", async () => {
        const { lockedEntry } = await createScenario();
        folderLevels.set("folder-locked", new Map([[REVIEWER.id, "no-access"]]));
        const reviewer = createGraphQLClient({ identity: REVIEWER, permissions: CMS_READER });

        const result = await run(reviewer, GET_TARGET_REVIEW, {
            modelId: "author",
            revisionId: lockedEntry.id
        });

        expect(result.getCmsEntryTargetReview).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to view this review.",
                data: { action: "view this review" }
            }
        });
    });

    it("returns NotAuthorized for a revision that does not exist", async () => {
        await createScenario();
        const reviewer = createGraphQLClient({ identity: REVIEWER, permissions: CMS_READER });

        const result = await run(reviewer, GET_TARGET_REVIEW, {
            modelId: "author",
            revisionId: "missing#0001"
        });

        expect(result.getCmsEntryTargetReview).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to view this review.",
                data: { action: "view this review" }
            }
        });
    });

    it("returns the revision id validation error for a malformed revision id", async () => {
        await createScenario();
        const requester = createGraphQLClient({ identity: REQUESTER, permissions: CMS_WRITER });

        for (const revisionId of ["#0001", "abc", "abc#x"]) {
            const result = await run(requester, REQUEST_REVIEW, { modelId: "author", revisionId });

            expect(result.requestCmsEntryReview).toEqual({
                data: null,
                error: {
                    code: "Workflows/Review/ValidationError",
                    message: "The revision id is not valid.",
                    data: null
                }
            });
        }
    });

    it("returns the revision id validation error from the target review read and the cancel for delete", async () => {
        const { entry } = await createScenario();
        const admin = createGraphQLClient();
        const validation = {
            code: "Workflows/Review/ValidationError",
            message: "The revision id is not valid.",
            data: null
        };

        for (const revisionId of ["#0001", "abc", "abc#x"]) {
            const read = await run(admin, GET_TARGET_REVIEW, { modelId: "author", revisionId });
            const cancel = await run(admin, CANCEL_REVIEWS_FOR_DELETE, {
                modelId: "author",
                entryId: entry.entryId,
                revisionId,
                action: "trash"
            });

            expect(read.getCmsEntryTargetReview).toEqual({ data: null, error: validation });
            expect(cancel.cancelCmsEntryReviewsForDelete).toEqual({
                data: null,
                error: validation
            });
        }
    });

    it("reports a review of another app as not found", async () => {
        await createScenario();
        const wbReview = await createWbReview();
        const reviewer = createGraphQLClient({ identity: REVIEWER, permissions: CMS_READER });

        const result = await run(reviewer, GET_REVIEW, { id: wbReview.id });

        expect(result.getReview.data).toBeNull();
        expect(result.getReview.error).toMatchObject({
            code: "Workflows/Review/NotFound",
            data: { id: wbReview.id }
        });
    });

    it("reports a workflow of another app as not found through get and delete", async () => {
        await createWbReview();
        const editor = createGraphQLClient({ identity: EDITOR, permissions: EDITOR_PERMISSIONS });

        const read = await run(editor, GET_WORKFLOW, { id: "wb-workflow" });
        const deleted = await run(editor, DELETE_WORKFLOW, { id: "wb-workflow" });

        for (const response of [read.getCmsEntryWorkflow, deleted.deleteCmsEntryWorkflow]) {
            expect(response.data).toBeNull();
            expect(response.error).toMatchObject({
                code: "Workflows/Workflow/NotFound",
                data: { id: "wb-workflow" }
            });
        }
        const admin = await createUserContext();
        const stillThere = expectOk(
            await admin.container.resolve(GetWorkflowUseCase).execute({ id: "wb-workflow" })
        );
        expect(stillThere.models).toEqual(["wb.page"]);
    });

    it("reports a review of another app as not found for a step action, without changing it", async () => {
        const wbReview = await createWbReview();
        const reviewer = createGraphQLClient({
            identity: REVIEWER,
            permissions: CMS_READER,
            legacyPlugins: [countEngineCalls]
        });

        const result = await run(reviewer, START_STEP, {
            reviewId: wbReview.id,
            stepId: STEP_ID
        });

        expect(result.startReviewStep.data).toBeNull();
        expect(result.startReviewStep.error).toMatchObject({
            code: "Workflows/Review/NotFound",
            data: { id: wbReview.id }
        });
        expect(engineCalls).not.toContain("StartReviewStep");
    });

    it("drops skip entries from the review read for a plain reviewer through GraphQL", async () => {
        const { admin, review } = await createScenario();
        await seedAssignmentRecords(admin, review);
        const reviewer = createGraphQLClient({ identity: REVIEWER, permissions: CMS_READER });

        const result = await run(reviewer, GET_REVIEW, { id: review.id });

        expect(result.getReview.data.review.steps).toEqual([
            {
                id: STEP_ID,
                description: "This is step 1",
                assignments: [{ kind: "outcome", source: "pool", userId: null, reason: null }]
            }
        ]);
    });

    it("lists only CMS reviews", async () => {
        const { review, lockedReview } = await createScenario();
        await createWbReview();
        const requester = createGraphQLClient({ identity: REQUESTER, permissions: CMS_WRITER });

        const result = await run(requester, LIST_REVIEWS, { scope: "myRequests" });

        const rows = result.listCmsEntryReviews.data;
        expect(rows.map((row: { review: { model: string } }) => row.review.model)).toEqual([
            "cms.author",
            "cms.author"
        ]);
        expect(rows.map((row: { review: { id: string } }) => row.review.id).sort()).toEqual(
            [review.id, lockedReview.id].sort()
        );
        expect(result.listCmsEntryReviews.meta).toEqual({ cursor: null, hasMoreItems: false });
        expect(result.listCmsEntryReviews.error).toBeNull();
    });

    it("filters the review list by a second model", async () => {
        const { review } = await createScenario();
        const admin = await createUserContext({ legacyPlugins: createExtraModelPlugins() });
        expectOk(
            await storeWorkflow(admin, {
                ...createWorkflowValues(["cms.book"]),
                id: "workflow-book",
                name: "Books review"
            })
        );
        const book = await createModelEntry(admin, "book", { name: "Dune" });
        const bookReview = await requestEntryReview(admin, book, REQUESTER, "cms.book");
        const requester = createGraphQLClient({
            identity: REQUESTER,
            permissions: CMS_WRITER,
            legacyPlugins: createExtraModelPlugins()
        });

        const books = await run(requester, LIST_REVIEWS, {
            scope: "myRequests",
            where: { modelId: "book" }
        });
        const authors = await run(requester, LIST_REVIEWS, {
            scope: "myRequests",
            where: { modelId: "author" }
        });

        expect(
            books.listCmsEntryReviews.data.map((row: { review: { id: string } }) => row.review.id)
        ).toEqual([bookReview.id]);
        expect(
            authors.listCmsEntryReviews.data.map(
                (row: { review: { model: string } }) => row.review.model
            )
        ).toEqual(["cms.author", "cms.author"]);
        expect(authors.listCmsEntryReviews.data).not.toContainEqual(
            expect.objectContaining({ review: expect.objectContaining({ id: bookReview.id }) })
        );
        expect(review.model).toBe("cms.author");
    });

    it("filters and pages the review list", async () => {
        const { review, lockedReview } = await createScenario();
        const requester = createGraphQLClient({ identity: REQUESTER, permissions: CMS_WRITER });

        const filtered = await run(requester, LIST_REVIEWS, {
            scope: "myRequests",
            where: { modelId: "author", titleContains: "Lock" }
        });
        const first = await run(requester, LIST_REVIEWS, {
            scope: "myRequests",
            sort: "lastChangedOn_ASC",
            limit: 1
        });
        const second = await run(requester, LIST_REVIEWS, {
            scope: "myRequests",
            sort: "lastChangedOn_ASC",
            limit: 1,
            after: first.listCmsEntryReviews.meta.cursor
        });

        expect(
            filtered.listCmsEntryReviews.data.map(
                (row: { review: { id: string } }) => row.review.id
            )
        ).toEqual([lockedReview.id]);
        expect(first.listCmsEntryReviews.meta.hasMoreItems).toBe(true);
        expect(
            [...first.listCmsEntryReviews.data, ...second.listCmsEntryReviews.data]
                .map((row: { review: { id: string } }) => row.review.id)
                .sort()
        ).toEqual([review.id, lockedReview.id].sort());
    });

    it("lists the all scope for a viewer without reassign: the reviews that involve them", async () => {
        const { review, lockedReview } = await createScenario();
        const reviewer = createGraphQLClient({ identity: REVIEWER, permissions: CMS_READER });

        const result = await run(reviewer, LIST_REVIEWS, { scope: "all" });

        expect(result.listCmsEntryReviews.error).toBeNull();
        expect(
            result.listCmsEntryReviews.data
                .map((row: { review: { id: string } }) => row.review.id)
                .sort()
        ).toEqual([review.id, lockedReview.id].sort());
    });

    it("starts, takes over and approves a step", async () => {
        const { review } = await createScenario();
        const reviewer = createGraphQLClient({ identity: REVIEWER, permissions: CMS_READER });
        const otherReviewer = createGraphQLClient({
            identity: OTHER_REVIEWER,
            permissions: CMS_READER
        });
        const step = { reviewId: review.id, stepId: STEP_ID };

        const started = await run(reviewer, START_STEP, step);
        const takenOver = await run(otherReviewer, TAKE_OVER_STEP, step);
        const approved = await run(otherReviewer, APPROVE_STEP, { ...step, comment: null });

        expect(started.startReviewStep.data).toMatchObject({
            currentStepState: "inReview",
            currentOwnerId: REVIEWER.id
        });
        expect(takenOver.takeOverReviewStep.data.currentOwnerId).toBe(OTHER_REVIEWER.id);
        expect(approved.approveReviewStep.data.state).toBe("approved");
    });

    describe("take over notifyPreviousOwner", () => {
        const recorder = (container: Container) => {
            container.registerDecorator(RecordingEventPublisher);
        };

        const startThenTakeOver = async (variables: Record<string, unknown>) => {
            const { review } = await createScenario();
            const reviewer = createGraphQLClient({
                identity: REVIEWER,
                permissions: CMS_READER,
                legacyPlugins: [recorder]
            });
            const otherReviewer = createGraphQLClient({
                identity: OTHER_REVIEWER,
                permissions: CMS_READER,
                legacyPlugins: [recorder]
            });
            const step = { reviewId: review.id, stepId: STEP_ID };
            await run(reviewer, START_STEP, step);
            recordedEvents.length = 0;
            return run(otherReviewer, TAKE_OVER_STEP, { ...step, ...variables });
        };

        const takenOverFlags = () => {
            return recordedEvents
                .filter(event => event.eventType === "Workflows/Review/StepTakenOver")
                .map(event => event.payload.fact.notifyPreviousOwner);
        };

        it("is true when the argument is omitted", async () => {
            const result = await startThenTakeOver({});

            expect(result.takeOverReviewStep.error).toBeNull();
            expect(takenOverFlags()).toEqual([true]);
        });

        it("is true when the argument is explicitly true", async () => {
            const result = await startThenTakeOver({ notifyPreviousOwner: true });

            expect(result.takeOverReviewStep.error).toBeNull();
            expect(takenOverFlags()).toEqual([true]);
        });

        it("is false when the argument is false", async () => {
            const result = await startThenTakeOver({ notifyPreviousOwner: false });

            expect(result.takeOverReviewStep.error).toBeNull();
            expect(takenOverFlags()).toEqual([false]);
        });

        it("is true when the argument is explicitly null", async () => {
            const result = await startThenTakeOver({ notifyPreviousOwner: null });

            expect(result.takeOverReviewStep.error).toBeNull();
            expect(takenOverFlags()).toEqual([true]);
        });
    });

    it("rejects a step only with a comment of at least 10 characters", async () => {
        const { review } = await createScenario();
        const reviewer = createGraphQLClient({ identity: REVIEWER, permissions: CMS_READER });
        const step = { reviewId: review.id, stepId: STEP_ID };
        await run(reviewer, START_STEP, step);

        const tooShort = await run(reviewer, REJECT_STEP, { ...step, comment: "  No.  " });
        const rejected = await run(reviewer, REJECT_STEP, {
            ...step,
            comment: "Needs another pass."
        });

        expect(tooShort.rejectReviewStep.error).toMatchObject({
            code: "Workflows/Review/ValidationError",
            message: "A rejection needs a comment of at least 10 characters."
        });
        expect(rejected.rejectReviewStep.data.state).toBe("rejected");
    });

    it("returns Workflows/Workflow/NotAuthorized with data through GraphQL", async () => {
        const { review } = await createScenario();
        const reviewer = createGraphQLClient({ identity: REVIEWER, permissions: CMS_READER });
        const requester = createGraphQLClient({ identity: REQUESTER, permissions: CMS_WRITER });

        const refused = await run(reviewer, CANCEL_REVIEW, { reviewId: review.id });
        const cancelled = await run(requester, CANCEL_REVIEW, { reviewId: review.id });

        expect(refused.cancelReview).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to cancel a review requested by someone else.",
                data: { action: "cancel a review requested by someone else" }
            }
        });
        expect(cancelled.cancelReview.data.state).toBe("cancelled");
    });

    it("cancels the reviews of an entry before it is trashed", async () => {
        const { entry, review } = await createScenario();
        const admin = createGraphQLClient();

        const result = await run(admin, CANCEL_REVIEWS_FOR_DELETE, {
            modelId: "author",
            entryId: entry.entryId,
            action: "trash"
        });

        expect(result.cancelCmsEntryReviewsForDelete.error).toBeNull();
        expect(result.cancelCmsEntryReviewsForDelete.data).toEqual([
            expect.objectContaining({ id: review.id, state: "cancelled" })
        ]);
    });

    it("lists the bindable models for an editor and refuses everyone else", async () => {
        await createScenario();
        const editor = createGraphQLClient({ identity: EDITOR, permissions: EDITOR_PERMISSIONS });
        const reader = createGraphQLClient({ identity: READER, permissions: CMS_READER });

        const listed = await run(editor, LIST_MODELS, { search: "auth" });
        const refused = await run(reader, LIST_MODELS);

        expect(listed.listCmsEntryWorkflowModels.data).toEqual([
            {
                model: "cms.author",
                modelId: "author",
                name: "Author",
                workflow: { id: "workflow-1", name: "Test Workflow", stepCount: 1 }
            }
        ]);
        expect(listed.listCmsEntryWorkflowModels.meta).toEqual({
            cursor: null,
            hasMoreItems: false
        });
        expect(refused.listCmsEntryWorkflowModels).toEqual({
            data: null,
            meta: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to manage workflows.",
                data: { action: "manage workflows" }
            }
        });
    });

    it("returns the anonymous refusal with its code", async () => {
        await createScenario();
        const anonymous = createGraphQLClient({ identity: null, permissions: [] });

        const result = await run(anonymous, LIST_REVIEWS, { scope: "pool" });

        expect(result.listCmsEntryReviews.error.code).toBe("Security/Identity/NotAuthenticated");
        expect(result.listCmsEntryReviews.data).toBeNull();
    });
});
