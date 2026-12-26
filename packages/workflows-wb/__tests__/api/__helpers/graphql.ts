import { createUserHandler } from "./userContext.js";
import { type UserContextParams } from "./userContext.js";

export const asGraphQLUser = (params: UserContextParams = {}) => {
    const handler = createUserHandler(params);
    return {
        context: handler.context,
        run: async (query: string, variables: Record<string, unknown> = {}) => {
            const [body] = await handler.invoke({ body: { query, variables } });
            return body;
        }
    };
};

const ERROR_FIELDS = `
    error {
        code
        message
        data
    }
`;

const WORKFLOW_FIELDS = `
    id
    name
    models
    savedOn
    steps {
        id
        title
        type
        config
    }
`;

const REVIEW_FIELDS = `
    id
    model
    targetId
    targetRevisionId
    title
    isActive
    state
    currentStepId
    currentStepState
    currentStepType
    createdBy {
        id
        displayName
    }
    steps {
        id
        state
        owner {
            id
        }
        comment
    }
`;

const FLAGS_FIELDS = `
    flags {
        canStart
        canTakeOver
        canApprove
        canReject
        canCancel
        canReassign
        canRestart
    }
`;

const REVIEW_DETAIL_FIELDS = `
    review {
        ${REVIEW_FIELDS}
        steps {
            id
            description
            assignments {
                id
                kind
                source
                userId
                reason
            }
        }
    }
    ${FLAGS_FIELDS}
`;

export const LIST_WORKFLOWS = `
    query ListWorkflows {
        websiteBuilder {
            listWebsiteBuilderPageWorkflows {
                data { ${WORKFLOW_FIELDS} }
                meta {
                    cursor
                    hasMoreItems
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_WORKFLOW = `
    query GetWorkflow($id: ID!) {
        websiteBuilder {
            getWebsiteBuilderPageWorkflow(id: $id) {
                data { ${WORKFLOW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const STORE_WORKFLOW = `
    mutation StoreWorkflow($data: WorkflowsWorkflowInput!, $savedOn: String) {
        websiteBuilder {
            storeWebsiteBuilderPageWorkflow(data: $data, savedOn: $savedOn) {
                data { ${WORKFLOW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const DELETE_WORKFLOW = `
    mutation DeleteWorkflow($id: ID!) {
        websiteBuilder {
            deleteWebsiteBuilderPageWorkflow(id: $id) {
                data { id }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_REVIEW = `
    query GetReview($id: ID!) {
        workflows {
            getReview(id: $id) {
                data { ${REVIEW_DETAIL_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_TARGET_REVIEW = `
    query GetTargetReview($revisionId: ID!) {
        websiteBuilder {
            getWebsiteBuilderPageTargetReview(revisionId: $revisionId) {
                data { ${REVIEW_DETAIL_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const LIST_REVIEWS = `
    query ListReviews(
        $scope: WorkflowsReviewListScope!
        $where: WbPageReviewListWhere
        $sort: WorkflowsReviewListSort
        $limit: Int
        $after: String
    ) {
        websiteBuilder {
            listWebsiteBuilderPageReviews(
                scope: $scope
                where: $where
                sort: $sort
                limit: $limit
                after: $after
            ) {
                data {
                    review { ${REVIEW_FIELDS} }
                    ${FLAGS_FIELDS}
                }
                meta {
                    cursor
                    hasMoreItems
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const REQUEST_REVIEW = `
    mutation RequestReview($revisionId: ID!, $picks: [WorkflowsReviewPickInput!]) {
        websiteBuilder {
            requestWebsiteBuilderPageReview(revisionId: $revisionId, picks: $picks) {
                data { ${REVIEW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const START_STEP = `
    mutation StartStep($reviewId: ID!, $stepId: ID!) {
        workflows {
            startReviewStep(reviewId: $reviewId, stepId: $stepId) {
                data { ${REVIEW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const TAKE_OVER_STEP = `
    mutation TakeOverStep($reviewId: ID!, $stepId: ID!, $notifyPreviousOwner: Boolean) {
        workflows {
            takeOverReviewStep(
                reviewId: $reviewId
                stepId: $stepId
                notifyPreviousOwner: $notifyPreviousOwner
            ) {
                data { ${REVIEW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const APPROVE_STEP = `
    mutation ApproveStep($reviewId: ID!, $stepId: ID!, $comment: String) {
        workflows {
            approveReviewStep(
                reviewId: $reviewId
                stepId: $stepId
                comment: $comment
            ) {
                data { ${REVIEW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const REJECT_STEP = `
    mutation RejectStep($reviewId: ID!, $stepId: ID!, $comment: String) {
        workflows {
            rejectReviewStep(
                reviewId: $reviewId
                stepId: $stepId
                comment: $comment
            ) {
                data { ${REVIEW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const CANCEL_REVIEW = `
    mutation CancelReview($reviewId: ID!) {
        workflows {
            cancelReview(reviewId: $reviewId) {
                data { ${REVIEW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const CANCEL_REVIEWS_FOR_DELETE = `
    mutation CancelReviewsForDelete(
        $pageId: ID!
        $revisionId: ID
        $action: WorkflowsReviewsForDeleteAction!
    ) {
        websiteBuilder {
            cancelWebsiteBuilderPageReviewsForDelete(
                pageId: $pageId
                revisionId: $revisionId
                action: $action
            ) {
                data { ${REVIEW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_PAGE_SYSTEM = `
    query GetPageSystem($id: ID!) {
        websiteBuilder {
            getPageById(id: $id) {
                data {
                    id
                    system {
                        workflow {
                            workflowId
                            reviewState
                            stepId
                            stepName
                            stepState
                        }
                    }
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

export const TYPE_FIELDS = `
    query TypeFields($name: String!) {
        __type(name: $name) {
            fields {
                name
            }
        }
    }
`;

const CANDIDATE_FIELDS = `
    id
    displayName
    excluded
    excludedReason
    teams
`;

const INSPECTION_FIELDS = `
    owner {
        id
        displayName
    }
    source
    ruleId
    strategy
    trace {
        ruleId
        outcome
        reason
        failedConditions
    }
    skipped {
        userId
        displayName
        reason
    }
    narrowedTeamId
    candidateIds
    candidateCount
`;

export const LIST_STEP_CANDIDATES = `
    query ListStepCandidates($workflowId: ID!, $stepId: ID!, $revisionId: ID!) {
        websiteBuilder {
            listWebsiteBuilderPageStepCandidates(
                workflowId: $workflowId
                stepId: $stepId
                revisionId: $revisionId
            ) {
                data { ${CANDIDATE_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const LIST_REVIEW_STEP_CANDIDATES = `
    query ListReviewStepCandidates($reviewId: ID!, $stepId: ID!) {
        workflows {
            listReviewStepCandidates(reviewId: $reviewId, stepId: $stepId) {
                data { ${CANDIDATE_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const INSPECT_ROUTING = `
    query InspectRouting($stepConfig: JSON!, $requesterId: ID!, $folderId: ID) {
        websiteBuilder {
            inspectWebsiteBuilderPageRouting(
                stepConfig: $stepConfig
                requesterId: $requesterId
                folderId: $folderId
            ) {
                data { ${INSPECTION_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const FOLDER_EXISTS = `
    query FolderExists($id: ID!) {
        websiteBuilder {
            websiteBuilderPageFolderExists(id: $id) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const REASSIGN_STEP = `
    mutation ReassignStep($reviewId: ID!, $stepId: ID!, $userId: ID!) {
        workflows {
            reassignReviewStep(
                reviewId: $reviewId
                stepId: $stepId
                userId: $userId
            ) {
                data { ${REVIEW_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const RESTART_STEP = `
    mutation RestartStep($reviewId: ID!, $stepId: ID!) {
        workflows {
            restartReviewStep(reviewId: $reviewId, stepId: $stepId) {
                data {
                    id
                    currentStepState
                    steps { id state comment taskId runs { taskId outcome reason } }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;
