import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { PersistenceError } from "@webiny/workflows/api/domain/PersistenceError.js";
import { ErrorResponse, ListErrorResponse, ListResponse, Response } from "@webiny/api-graphql";
import { parseIdentifier } from "@webiny/utils";
import type { ReviewPick } from "@webiny/workflows/api/domain/review/types.js";
import { ReviewValidationError } from "@webiny/workflows/api/domain/review/errors.js";
import type { WorkflowValues } from "@webiny/workflows/api/domain/workflow/types.js";
import { isValidRevisionId } from "./isValidRevisionId.js";
import { ListWebsiteBuilderPageWorkflowsUseCase } from "~/api/features/wrappers/ListWebsiteBuilderPageWorkflows/index.js";
import { GetWebsiteBuilderPageWorkflowUseCase } from "~/api/features/wrappers/GetWebsiteBuilderPageWorkflow/index.js";
import { StoreWebsiteBuilderPageWorkflowUseCase } from "~/api/features/wrappers/StoreWebsiteBuilderPageWorkflow/index.js";
import { DeleteWebsiteBuilderPageWorkflowUseCase } from "~/api/features/wrappers/DeleteWebsiteBuilderPageWorkflow/index.js";
import { GetWebsiteBuilderPageReviewUseCase } from "~/api/features/wrappers/GetWebsiteBuilderPageReview/index.js";
import { GetWebsiteBuilderPageTargetReviewUseCase } from "~/api/features/wrappers/GetWebsiteBuilderPageTargetReview/index.js";
import { GetWebsiteBuilderPageReviewStepRunUseCase } from "~/api/features/wrappers/GetWebsiteBuilderPageReviewStepRun/index.js";
import { ListWebsiteBuilderPageReviewsUseCase } from "~/api/features/wrappers/ListWebsiteBuilderPageReviews/index.js";
import { RequestWebsiteBuilderPageReviewUseCase } from "~/api/features/wrappers/RequestWebsiteBuilderPageReview/index.js";
import { StartWebsiteBuilderPageReviewStepUseCase } from "~/api/features/wrappers/StartWebsiteBuilderPageReviewStep/index.js";
import { TakeOverWebsiteBuilderPageReviewStepUseCase } from "~/api/features/wrappers/TakeOverWebsiteBuilderPageReviewStep/index.js";
import { ApproveWebsiteBuilderPageReviewStepUseCase } from "~/api/features/wrappers/ApproveWebsiteBuilderPageReviewStep/index.js";
import { RejectWebsiteBuilderPageReviewStepUseCase } from "~/api/features/wrappers/RejectWebsiteBuilderPageReviewStep/index.js";
import { CancelWebsiteBuilderPageReviewUseCase } from "~/api/features/wrappers/CancelWebsiteBuilderPageReview/index.js";
import { CancelWebsiteBuilderPageReviewsForDeleteUseCase } from "~/api/features/wrappers/CancelWebsiteBuilderPageReviewsForDelete/index.js";
import { ReassignWebsiteBuilderPageReviewStepUseCase } from "~/api/features/wrappers/ReassignWebsiteBuilderPageReviewStep/index.js";
import { RestartWebsiteBuilderPageReviewStepUseCase } from "~/api/features/wrappers/RestartWebsiteBuilderPageReviewStep/index.js";
import { ListWebsiteBuilderPageStepCandidatesUseCase } from "~/api/features/wrappers/ListWebsiteBuilderPageStepCandidates/index.js";
import { ListWebsiteBuilderPageReviewStepCandidatesUseCase } from "~/api/features/wrappers/ListWebsiteBuilderPageReviewStepCandidates/index.js";
import { InspectWebsiteBuilderPageRoutingUseCase } from "~/api/features/wrappers/InspectWebsiteBuilderPageRouting/index.js";
import { WebsiteBuilderPageFolderExistsUseCase } from "~/api/features/wrappers/WebsiteBuilderPageFolderExists/index.js";
import type { ReviewActiveOnTrashAction } from "@webiny/workflows/shared/review/ReviewActiveOnTrashAction.js";

interface StoreWebsiteBuilderPageWorkflowArgs {
    data: WorkflowValues;
    /** The `savedOn` the editor loaded (D131); a string, not `DateTime` (R104). */
    savedOn?: string | null;
}

interface GetWebsiteBuilderPageTargetReviewArgs {
    revisionId: string;
}

interface RequestWebsiteBuilderPageReviewArgs {
    /** `<pageId>#<version>`; the page id is parsed from it (R88). */
    revisionId: string;
    picks?: ReviewPick[] | null;
}

interface CancelWebsiteBuilderPageReviewsForDeleteArgs {
    pageId: string;
    revisionId?: string | null;
    action: ReviewActiveOnTrashAction;
}

interface ListWebsiteBuilderPageStepCandidatesArgs {
    workflowId: string;
    stepId: string;
    /** `<pageId>#<version>`; the page id is parsed from it (R88). */
    revisionId: string;
}

/**
 * Website Builder envelopes, its list filter and root fields. Every other type is a shared
 * `Workflows*` type of the api-workflows schema (R100), built into the same `/graphql` document.
 * `WbPageReviewListWhere` has no `modelId`: the WB list covers `wb.page` only.
 */
const WB_WORKFLOWS_TYPE_DEFS = /* GraphQL */ `
    type WbPageWorkflowResponse {
        data: WorkflowsWorkflow
        error: WorkflowsError
    }

    type WbPageWorkflowListResponse {
        data: [WorkflowsWorkflow!]
        meta: WorkflowsListMeta
        error: WorkflowsError
    }

    type WbPageReviewResponse {
        data: WorkflowsReview
        error: WorkflowsError
    }

    type WbPageReviewArrayResponse {
        data: [WorkflowsReview!]
        error: WorkflowsError
    }

    type WbPageReviewWithFlagsResponse {
        data: WorkflowsReviewWithFlags
        error: WorkflowsError
    }

    type WbPageReviewStepRunResponse {
        data: WorkflowsStepRunInfo
        error: WorkflowsError
    }

    type WbPageReviewListResponse {
        data: [WorkflowsReviewWithFlags!]
        meta: WorkflowsListMeta
        error: WorkflowsError
    }

    type WbPageStepCandidateListResponse {
        data: [WorkflowsStepCandidate!]
        error: WorkflowsError
    }

    type WbPageRoutingInspectionResponse {
        data: WorkflowsRoutingInspection
        error: WorkflowsError
    }

    input WbPageReviewListWhere {
        titleContains: String
        "Default all; applies to every scope."
        state: WorkflowsReviewListState
    }

    extend type WbQuery {
        listWebsiteBuilderPageWorkflows: WbPageWorkflowListResponse!
        getWebsiteBuilderPageWorkflow(id: ID!): WbPageWorkflowResponse!
        getWebsiteBuilderPageReview(id: ID!): WbPageReviewWithFlagsResponse!
        "The active review of a page revision; data is null when it has none."
        getWebsiteBuilderPageTargetReview(revisionId: ID!): WbPageReviewWithFlagsResponse!
        "The background task of one step attempt; needs workflows editor or reassign (R258). data is null when the task is gone."
        getWebsiteBuilderPageReviewStepRun(
            reviewId: ID!
            stepId: ID!
            taskId: ID!
        ): WbPageReviewStepRunResponse!
        listWebsiteBuilderPageReviews(
            "all: every review with reassign, else the reviews that involve the viewer."
            scope: WorkflowsReviewListScope!
            where: WbPageReviewListWhere
            sort: WorkflowsReviewListSort
            limit: Int
            after: String
        ): WbPageReviewListResponse!
        "Who could take a step of a review of this page revision (request dialog, R120)."
        listWebsiteBuilderPageStepCandidates(
            workflowId: ID!
            stepId: ID!
            revisionId: ID!
        ): WbPageStepCandidateListResponse!
        "Who a review step can be reassigned to (R120)."
        listWebsiteBuilderPageReviewStepCandidates(
            reviewId: ID!
            stepId: ID!
        ): WbPageStepCandidateListResponse!
        "folderId: a page folder; omitted or null is the root (R121)."
        inspectWebsiteBuilderPageRouting(
            stepConfig: JSON!
            requesterId: ID!
            folderId: ID
        ): WbPageRoutingInspectionResponse!
        "Whether a page folder still exists; the answer only (D69)."
        websiteBuilderPageFolderExists(id: ID!): WorkflowsBooleanResponse!
    }

    extend type WbMutation {
        "savedOn: the value the editor loaded; omit when creating (D131, R104)."
        storeWebsiteBuilderPageWorkflow(
            data: WorkflowsWorkflowInput!
            savedOn: String
        ): WbPageWorkflowResponse!
        deleteWebsiteBuilderPageWorkflow(id: ID!): WbPageWorkflowResponse!
        requestWebsiteBuilderPageReview(
            revisionId: ID!
            picks: [WorkflowsReviewPickInput!]
        ): WbPageReviewResponse!
        startWebsiteBuilderPageReviewStep(reviewId: ID!, stepId: ID!): WbPageReviewResponse!
        takeOverWebsiteBuilderPageReviewStep(
            reviewId: ID!
            stepId: ID!
            notifyPreviousOwner: Boolean = true
        ): WbPageReviewResponse!
        reassignWebsiteBuilderPageReviewStep(
            reviewId: ID!
            stepId: ID!
            userId: ID!
        ): WbPageReviewResponse!
        restartWebsiteBuilderPageReviewStep(reviewId: ID!, stepId: ID!): WbPageReviewResponse!
        approveWebsiteBuilderPageReviewStep(
            reviewId: ID!
            stepId: ID!
            comment: String
        ): WbPageReviewResponse!
        rejectWebsiteBuilderPageReviewStep(
            reviewId: ID!
            stepId: ID!
            comment: String
        ): WbPageReviewResponse!
        cancelWebsiteBuilderPageReview(reviewId: ID!): WbPageReviewResponse!
        "Cancels every in-progress review of the page, or of one revision when \`revisionId\` is given, before a trash or delete (D134)."
        cancelWebsiteBuilderPageReviewsForDelete(
            pageId: ID!
            revisionId: ID
            action: WorkflowsReviewsForDeleteAction!
        ): WbPageReviewArrayResponse!
    }
`;

/**
 * Website Builder pages workflow and review operations on the `websiteBuilder` root of `/graphql`
 * (R88, D136). Each resolver calls its wrapper use case inline (D132); the wrappers check
 * identity, permissions and page access (D133). Registered only with the
 * `advancedPublishingWorkflow` license (R100).
 */
class WebsiteBuilderWorkflowsSchemaFactoryImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("workflows-wb/WebsiteBuilderWorkflowsSchemaFactory");

    public async execute(builder: GraphQLSchemaFactory.SchemaBuilder): GraphQLSchemaFactory.Return {
        builder.addTypeDefs(WB_WORKFLOWS_TYPE_DEFS);

        // Workflows
        builder.addResolver({
            path: "WbQuery.listWebsiteBuilderPageWorkflows",
            dependencies: [ListWebsiteBuilderPageWorkflowsUseCase, Logger],
            resolver: (
                listWorkflows: ListWebsiteBuilderPageWorkflowsUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async () => {
                    const result = await listWorkflows.execute();
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ListErrorResponse(result.error);
                    }
                    // Unpaged (R59): one page with every pages workflow.
                    return new ListResponse(result.value, { cursor: null, hasMoreItems: false });
                };
            }
        });

        builder.addResolver<GetWebsiteBuilderPageWorkflowUseCase.Input>({
            path: "WbQuery.getWebsiteBuilderPageWorkflow",
            dependencies: [GetWebsiteBuilderPageWorkflowUseCase, Logger],
            resolver: (
                getWorkflow: GetWebsiteBuilderPageWorkflowUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await getWorkflow.execute({ id: args.id });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<StoreWebsiteBuilderPageWorkflowArgs>({
            path: "WbMutation.storeWebsiteBuilderPageWorkflow",
            dependencies: [StoreWebsiteBuilderPageWorkflowUseCase, Logger],
            resolver: (
                storeWorkflow: StoreWebsiteBuilderPageWorkflowUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await storeWorkflow.execute({
                        workflow: args.data,
                        savedOn: args.savedOn
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<DeleteWebsiteBuilderPageWorkflowUseCase.Input>({
            path: "WbMutation.deleteWebsiteBuilderPageWorkflow",
            dependencies: [DeleteWebsiteBuilderPageWorkflowUseCase, Logger],
            resolver: (
                deleteWorkflow: DeleteWebsiteBuilderPageWorkflowUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await deleteWorkflow.execute({ id: args.id });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        // Review reads
        builder.addResolver<GetWebsiteBuilderPageReviewUseCase.Input>({
            path: "WbQuery.getWebsiteBuilderPageReview",
            dependencies: [GetWebsiteBuilderPageReviewUseCase, Logger],
            resolver: (
                getReview: GetWebsiteBuilderPageReviewUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await getReview.execute({ id: args.id });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<GetWebsiteBuilderPageReviewStepRunUseCase.Input>({
            path: "WbQuery.getWebsiteBuilderPageReviewStepRun",
            dependencies: [GetWebsiteBuilderPageReviewStepRunUseCase, Logger],
            resolver: (
                getStepRun: GetWebsiteBuilderPageReviewStepRunUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await getStepRun.execute({
                        reviewId: args.reviewId,
                        stepId: args.stepId,
                        taskId: args.taskId
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<GetWebsiteBuilderPageTargetReviewArgs>({
            path: "WbQuery.getWebsiteBuilderPageTargetReview",
            dependencies: [GetWebsiteBuilderPageTargetReviewUseCase, Logger],
            resolver: (
                getTargetReview: GetWebsiteBuilderPageTargetReviewUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    // A malformed revision id is a validation error, never a throw (R107).
                    if (!isValidRevisionId(args.revisionId)) {
                        return new ErrorResponse(
                            new ReviewValidationError("The revision id is not valid.")
                        );
                    }
                    const result = await getTargetReview.execute({
                        targetRevisionId: args.revisionId
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ListWebsiteBuilderPageReviewsUseCase.Input>({
            path: "WbQuery.listWebsiteBuilderPageReviews",
            dependencies: [ListWebsiteBuilderPageReviewsUseCase, Logger],
            resolver: (
                listReviews: ListWebsiteBuilderPageReviewsUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await listReviews.execute({
                        scope: args.scope,
                        where: args.where,
                        sort: args.sort,
                        limit: args.limit,
                        after: args.after
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ListErrorResponse(result.error);
                    }
                    return new ListResponse(result.value.items, result.value.meta);
                };
            }
        });

        // Review actions
        builder.addResolver<RequestWebsiteBuilderPageReviewArgs>({
            path: "WbMutation.requestWebsiteBuilderPageReview",
            dependencies: [RequestWebsiteBuilderPageReviewUseCase, Logger],
            resolver: (
                requestReview: RequestWebsiteBuilderPageReviewUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    // The page id comes from the revision id, `<pageId>#<version>` (R88); a
                    // malformed one is a validation error, never a throw (R107).
                    if (!isValidRevisionId(args.revisionId)) {
                        return new ErrorResponse(
                            new ReviewValidationError("The revision id is not valid.")
                        );
                    }
                    const result = await requestReview.execute({
                        targetId: parseIdentifier(args.revisionId).id,
                        targetRevisionId: args.revisionId,
                        picks: args.picks ?? undefined
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<StartWebsiteBuilderPageReviewStepUseCase.Input>({
            path: "WbMutation.startWebsiteBuilderPageReviewStep",
            dependencies: [StartWebsiteBuilderPageReviewStepUseCase, Logger],
            resolver: (
                startStep: StartWebsiteBuilderPageReviewStepUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await startStep.execute({
                        reviewId: args.reviewId,
                        stepId: args.stepId
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<TakeOverWebsiteBuilderPageReviewStepUseCase.Input>({
            path: "WbMutation.takeOverWebsiteBuilderPageReviewStep",
            dependencies: [TakeOverWebsiteBuilderPageReviewStepUseCase, Logger],
            resolver: (
                takeOverStep: TakeOverWebsiteBuilderPageReviewStepUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await takeOverStep.execute({
                        reviewId: args.reviewId,
                        stepId: args.stepId,
                        notifyPreviousOwner: args.notifyPreviousOwner
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ReassignWebsiteBuilderPageReviewStepUseCase.Input>({
            path: "WbMutation.reassignWebsiteBuilderPageReviewStep",
            dependencies: [ReassignWebsiteBuilderPageReviewStepUseCase, Logger],
            resolver: (
                reassignStep: ReassignWebsiteBuilderPageReviewStepUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await reassignStep.execute({
                        reviewId: args.reviewId,
                        stepId: args.stepId,
                        userId: args.userId
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<RestartWebsiteBuilderPageReviewStepUseCase.Input>({
            path: "WbMutation.restartWebsiteBuilderPageReviewStep",
            dependencies: [RestartWebsiteBuilderPageReviewStepUseCase, Logger],
            resolver: (
                restartStep: RestartWebsiteBuilderPageReviewStepUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await restartStep.execute({
                        reviewId: args.reviewId,
                        stepId: args.stepId
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ApproveWebsiteBuilderPageReviewStepUseCase.Input>({
            path: "WbMutation.approveWebsiteBuilderPageReviewStep",
            dependencies: [ApproveWebsiteBuilderPageReviewStepUseCase, Logger],
            resolver: (
                approveStep: ApproveWebsiteBuilderPageReviewStepUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await approveStep.execute({
                        reviewId: args.reviewId,
                        stepId: args.stepId,
                        comment: args.comment
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<RejectWebsiteBuilderPageReviewStepUseCase.Input>({
            path: "WbMutation.rejectWebsiteBuilderPageReviewStep",
            dependencies: [RejectWebsiteBuilderPageReviewStepUseCase, Logger],
            resolver: (
                rejectStep: RejectWebsiteBuilderPageReviewStepUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await rejectStep.execute({
                        reviewId: args.reviewId,
                        stepId: args.stepId,
                        comment: args.comment
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<CancelWebsiteBuilderPageReviewUseCase.Input>({
            path: "WbMutation.cancelWebsiteBuilderPageReview",
            dependencies: [CancelWebsiteBuilderPageReviewUseCase, Logger],
            resolver: (
                cancelReview: CancelWebsiteBuilderPageReviewUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await cancelReview.execute({ reviewId: args.reviewId });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<CancelWebsiteBuilderPageReviewsForDeleteArgs>({
            path: "WbMutation.cancelWebsiteBuilderPageReviewsForDelete",
            dependencies: [CancelWebsiteBuilderPageReviewsForDeleteUseCase, Logger],
            resolver: (
                cancelForDelete: CancelWebsiteBuilderPageReviewsForDeleteUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    // A given revision id must be well formed (R107).
                    if (
                        args.revisionId !== null &&
                        args.revisionId !== undefined &&
                        !isValidRevisionId(args.revisionId)
                    ) {
                        return new ErrorResponse(
                            new ReviewValidationError("The revision id is not valid.")
                        );
                    }
                    const result = await cancelForDelete.execute({
                        targetId: args.pageId,
                        targetRevisionId: args.revisionId,
                        action: args.action
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        // Routing (R120, R121, R124, R125)
        builder.addResolver<ListWebsiteBuilderPageStepCandidatesArgs>({
            path: "WbQuery.listWebsiteBuilderPageStepCandidates",
            dependencies: [ListWebsiteBuilderPageStepCandidatesUseCase, Logger],
            resolver: (
                listCandidates: ListWebsiteBuilderPageStepCandidatesUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    // A malformed revision id is a validation error, never a throw (R107).
                    if (!isValidRevisionId(args.revisionId)) {
                        return new ErrorResponse(
                            new ReviewValidationError("The revision id is not valid.")
                        );
                    }
                    const result = await listCandidates.execute({
                        workflowId: args.workflowId,
                        stepId: args.stepId,
                        targetId: parseIdentifier(args.revisionId).id,
                        targetRevisionId: args.revisionId
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ListWebsiteBuilderPageReviewStepCandidatesUseCase.Input>({
            path: "WbQuery.listWebsiteBuilderPageReviewStepCandidates",
            dependencies: [ListWebsiteBuilderPageReviewStepCandidatesUseCase, Logger],
            resolver: (
                listCandidates: ListWebsiteBuilderPageReviewStepCandidatesUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await listCandidates.execute({
                        reviewId: args.reviewId,
                        stepId: args.stepId
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<InspectWebsiteBuilderPageRoutingUseCase.Input>({
            path: "WbQuery.inspectWebsiteBuilderPageRouting",
            dependencies: [InspectWebsiteBuilderPageRoutingUseCase, Logger],
            resolver: (
                inspectRouting: InspectWebsiteBuilderPageRoutingUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await inspectRouting.execute({
                        stepConfig: args.stepConfig,
                        requesterId: args.requesterId,
                        folderId: args.folderId
                    });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<WebsiteBuilderPageFolderExistsUseCase.Input>({
            path: "WbQuery.websiteBuilderPageFolderExists",
            dependencies: [WebsiteBuilderPageFolderExistsUseCase, Logger],
            resolver: (
                folderExists: WebsiteBuilderPageFolderExistsUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await folderExists.execute({ id: args.id });
                    if (result.isFail()) {
                        if (PersistenceError.hasSource(result.error)) {
                            logger.error({ err: result.error.source }, result.error.message);
                        }
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        return builder;
    }
}

export const WebsiteBuilderWorkflowsSchemaFactory = GraphQLSchemaFactory.createImplementation({
    implementation: WebsiteBuilderWorkflowsSchemaFactoryImpl,
    dependencies: []
});
