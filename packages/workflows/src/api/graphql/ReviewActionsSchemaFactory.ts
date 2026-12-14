import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse, Response } from "@webiny/api-graphql";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";
import { AuthorizedGetReviewUseCase } from "~/api/features/review/AuthorizedGetReview/index.js";
import { AuthorizedGetReviewStepRunUseCase } from "~/api/features/review/AuthorizedGetReviewStepRun/index.js";
import { AuthorizedListReviewStepCandidatesUseCase } from "~/api/features/review/AuthorizedListReviewStepCandidates/index.js";
import { AuthorizedStartReviewStepUseCase } from "~/api/features/review/AuthorizedStartReviewStep/index.js";
import { AuthorizedTakeOverReviewStepUseCase } from "~/api/features/review/AuthorizedTakeOverReviewStep/index.js";
import { AuthorizedReassignReviewStepUseCase } from "~/api/features/review/AuthorizedReassignReviewStep/index.js";
import { AuthorizedRestartReviewStepUseCase } from "~/api/features/review/AuthorizedRestartReviewStep/index.js";
import { AuthorizedApproveReviewStepUseCase } from "~/api/features/review/AuthorizedApproveReviewStep/index.js";
import { AuthorizedRejectReviewStepUseCase } from "~/api/features/review/AuthorizedRejectReviewStep/index.js";
import { AuthorizedCancelReviewUseCase } from "~/api/features/review/AuthorizedCancelReview/index.js";

const REVIEW_ACTIONS_TYPE_DEFS = /* GraphQL */ `
    type WorkflowsReviewResponse {
        data: WorkflowsReview
        error: WorkflowsError
    }

    type WorkflowsReviewWithFlagsResponse {
        data: WorkflowsReviewWithFlags
        error: WorkflowsError
    }

    type WorkflowsStepRunInfoResponse {
        data: WorkflowsStepRunInfo
        error: WorkflowsError
    }

    type WorkflowsStepCandidateListResponse {
        data: [WorkflowsStepCandidate!]
        error: WorkflowsError
    }

    extend type WorkflowsQuery {
        "A review of any installed app, under that app's read rules, with the reading user's flags."
        getReview(id: ID!): WorkflowsReviewWithFlagsResponse!
        "The background task of one step attempt; needs workflows editor or reassign. data is null when the task is gone."
        getReviewStepRun(reviewId: ID!, stepId: ID!, taskId: ID!): WorkflowsStepRunInfoResponse!
        listReviewStepCandidates(reviewId: ID!, stepId: ID!): WorkflowsStepCandidateListResponse!
    }

    extend type WorkflowsMutation {
        startReviewStep(reviewId: ID!, stepId: ID!): WorkflowsReviewResponse!
        takeOverReviewStep(
            reviewId: ID!
            stepId: ID!
            notifyPreviousOwner: Boolean = true
        ): WorkflowsReviewResponse!
        reassignReviewStep(reviewId: ID!, stepId: ID!, userId: ID!): WorkflowsReviewResponse!
        restartReviewStep(reviewId: ID!, stepId: ID!): WorkflowsReviewResponse!
        approveReviewStep(reviewId: ID!, stepId: ID!, comment: String): WorkflowsReviewResponse!
        rejectReviewStep(reviewId: ID!, stepId: ID!, comment: String): WorkflowsReviewResponse!
        cancelReview(reviewId: ID!): WorkflowsReviewResponse!
    }
`;

/**
 * The review actions that take only a review id, on the `workflows` root of `/graphql`. The
 * authorized use cases answer for a review of any installed app, under that app's read rules.
 */
class ReviewActionsSchemaFactoryImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("workflows/ReviewActionsSchemaFactory");

    public async execute(builder: GraphQLSchemaFactory.SchemaBuilder): GraphQLSchemaFactory.Return {
        builder.addTypeDefs(REVIEW_ACTIONS_TYPE_DEFS);

        builder.addResolver<AuthorizedGetReviewUseCase.Input>({
            path: "WorkflowsQuery.getReview",
            dependencies: [AuthorizedGetReviewUseCase, Logger],
            resolver: (
                getReview: AuthorizedGetReviewUseCase.Interface,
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

        builder.addResolver<AuthorizedGetReviewStepRunUseCase.Input>({
            path: "WorkflowsQuery.getReviewStepRun",
            dependencies: [AuthorizedGetReviewStepRunUseCase, Logger],
            resolver: (
                getStepRun: AuthorizedGetReviewStepRunUseCase.Interface,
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

        builder.addResolver<AuthorizedListReviewStepCandidatesUseCase.Input>({
            path: "WorkflowsQuery.listReviewStepCandidates",
            dependencies: [AuthorizedListReviewStepCandidatesUseCase, Logger],
            resolver: (
                listCandidates: AuthorizedListReviewStepCandidatesUseCase.Interface,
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

        builder.addResolver<AuthorizedStartReviewStepUseCase.Input>({
            path: "WorkflowsMutation.startReviewStep",
            dependencies: [AuthorizedStartReviewStepUseCase, Logger],
            resolver: (
                startStep: AuthorizedStartReviewStepUseCase.Interface,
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

        builder.addResolver<AuthorizedTakeOverReviewStepUseCase.Input>({
            path: "WorkflowsMutation.takeOverReviewStep",
            dependencies: [AuthorizedTakeOverReviewStepUseCase, Logger],
            resolver: (
                takeOverStep: AuthorizedTakeOverReviewStepUseCase.Interface,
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

        builder.addResolver<AuthorizedReassignReviewStepUseCase.Input>({
            path: "WorkflowsMutation.reassignReviewStep",
            dependencies: [AuthorizedReassignReviewStepUseCase, Logger],
            resolver: (
                reassignStep: AuthorizedReassignReviewStepUseCase.Interface,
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

        builder.addResolver<AuthorizedRestartReviewStepUseCase.Input>({
            path: "WorkflowsMutation.restartReviewStep",
            dependencies: [AuthorizedRestartReviewStepUseCase, Logger],
            resolver: (
                restartStep: AuthorizedRestartReviewStepUseCase.Interface,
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

        builder.addResolver<AuthorizedApproveReviewStepUseCase.Input>({
            path: "WorkflowsMutation.approveReviewStep",
            dependencies: [AuthorizedApproveReviewStepUseCase, Logger],
            resolver: (
                approveStep: AuthorizedApproveReviewStepUseCase.Interface,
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

        builder.addResolver<AuthorizedRejectReviewStepUseCase.Input>({
            path: "WorkflowsMutation.rejectReviewStep",
            dependencies: [AuthorizedRejectReviewStepUseCase, Logger],
            resolver: (
                rejectStep: AuthorizedRejectReviewStepUseCase.Interface,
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

        builder.addResolver<AuthorizedCancelReviewUseCase.Input>({
            path: "WorkflowsMutation.cancelReview",
            dependencies: [AuthorizedCancelReviewUseCase, Logger],
            resolver: (
                cancelReview: AuthorizedCancelReviewUseCase.Interface,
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

        return builder;
    }
}

export const ReviewActionsSchemaFactory = GraphQLSchemaFactory.createImplementation({
    implementation: ReviewActionsSchemaFactoryImpl,
    dependencies: []
});
