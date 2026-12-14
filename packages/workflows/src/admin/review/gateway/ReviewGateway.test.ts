// @vitest-environment jsdom
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { ReviewAppGateway } from "~/admin/review/appGateway/abstractions.js";
import type { ListReviewsParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ReviewErrorDto } from "~/admin/review/gateway/dto.js";
import type { StepCandidateDto } from "~/admin/review/gateway/dto.js";
import type { WorkflowDto } from "~/admin/review/gateway/dto.js";
import { createFakeReviewAppGateway } from "~/admin/review/testing/fakeReviewAppGateway.js";
import type { FakeReviewAppGateway } from "~/admin/review/testing/fakeReviewAppGateway.js";
import type { ReviewAppGatewayOperation } from "~/admin/review/testing/fakeReviewAppGateway.js";
import { createBlockingReviewDto } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewDto } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlagsDto } from "~/admin/review/testing/reviewFixtures.js";
import { createStepRunInfoDto } from "~/admin/review/testing/reviewFixtures.js";
import { ReviewGateway as GatewayAbstraction } from "./abstractions.js";
import { ReviewGateway } from "./ReviewGateway.js";
import { APPROVE_REVIEW_STEP } from "./approveReviewStep.js";
import { CANCEL_REVIEW } from "./cancelReview.js";
import { GET_REVIEW } from "./getReview.js";
import { GET_REVIEW_STEP_RUN } from "./getReviewStepRun.js";
import { LIST_REVIEW_STEP_CANDIDATES } from "./listReviewStepCandidates.js";
import { REASSIGN_REVIEW_STEP } from "./reassignReviewStep.js";
import { REJECT_REVIEW_STEP } from "./rejectReviewStep.js";
import { RESTART_REVIEW_STEP } from "./restartReviewStep.js";
import { START_REVIEW_STEP } from "./startReviewStep.js";
import { TAKE_OVER_REVIEW_STEP } from "./takeOverReviewStep.js";
import type { ListReviewsAcrossAppsGatewayParams } from "./params.js";

const CMS_NAMESPACE = "cms.article";
const WB_NAMESPACE = "wb.page";
const REVISION_ID = "entry-1#0001";

const WORKFLOW: WorkflowDto = {
    id: "workflow-1",
    name: "Article review",
    models: [CMS_NAMESPACE],
    steps: []
};

const CANDIDATE: StepCandidateDto = {
    id: "user-1",
    displayName: "Ada",
    excluded: false,
    excludedReason: null,
    teams: ["Marketing"]
};

const ERROR: ReviewErrorDto = {
    code: "Workflows/Review/StepNotCurrent",
    message: "The step is not the current step.",
    data: { reviewId: "review-1", stepId: "step-1" }
};

const LIST_QUERY: ListReviewsParams = {
    scope: "myRequests",
    where: { titleContains: "launch" },
    sort: "lastChangedOn_DESC",
    limit: 20,
    after: "cursor-1"
};

const ACROSS_APPS_QUERY: ListReviewsAcrossAppsGatewayParams = {
    scope: "pool",
    where: { state: "inReview" },
    sort: "lastChangedOn_ASC",
    limit: 5,
    after: null
};

const client = { execute: vi.fn() };

const createGateway = (appGateways: FakeReviewAppGateway[]): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    for (const appGateway of appGateways) {
        container.registerInstance(ReviewAppGateway, appGateway);
    }
    container.register(ReviewGateway).inSingletonScope();
    return container.resolve(GatewayAbstraction);
};

interface NamespaceCase {
    method: ReviewAppGatewayOperation;
    // What the app gateway answers on success.
    data: unknown;
    // Runs the routing gateway's operation for one namespace.
    run: (gateway: GatewayAbstraction.Interface, namespace: string) => Promise<unknown>;
    // What the app gateway must receive: its old parameter, without the routing field.
    sent: (namespace: string) => unknown;
}

const namespaceCases: NamespaceCase[] = [
    {
        method: "getTargetReview",
        data: createReviewWithFlagsDto(),
        run: (gateway, namespace) => {
            return gateway.getTargetReview({ namespace, targetRevisionId: REVISION_ID });
        },
        sent: namespace => ({ namespace, targetRevisionId: REVISION_ID })
    },
    {
        method: "listStepCandidates",
        data: [CANDIDATE],
        run: (gateway, namespace) => {
            return gateway.listStepCandidates({
                workflowId: "workflow-1",
                stepId: "step-1",
                target: { namespace, targetRevisionId: REVISION_ID }
            });
        },
        sent: namespace => ({
            workflowId: "workflow-1",
            stepId: "step-1",
            target: { namespace, targetRevisionId: REVISION_ID }
        })
    },
    {
        method: "requestReview",
        data: createReviewDto(),
        run: (gateway, namespace) => {
            return gateway.requestReview({
                target: { namespace, targetRevisionId: REVISION_ID },
                picks: [{ stepId: "step-1", userId: "user-9" }]
            });
        },
        sent: namespace => ({
            target: { namespace, targetRevisionId: REVISION_ID },
            picks: [{ stepId: "step-1", userId: "user-9" }]
        })
    },
    {
        method: "cancelForDelete",
        data: [createReviewDto()],
        run: (gateway, namespace) => {
            return gateway.cancelForDelete({
                namespace,
                targetId: "entry-1",
                targetRevisionId: null,
                action: "trash"
            });
        },
        sent: namespace => ({
            namespace,
            targetId: "entry-1",
            targetRevisionId: null,
            action: "trash"
        })
    },
    {
        method: "listBlockingReviews",
        data: [createBlockingReviewDto()],
        run: (gateway, namespace) => {
            return gateway.listBlockingReviews({ namespace, targetIds: ["entry-1", "entry-2"] });
        },
        sent: namespace => ({ namespace, targetIds: ["entry-1", "entry-2"] })
    }
];

interface ReviewActionCase {
    name: string;
    field: string;
    document: string;
    data: unknown;
    run: (gateway: GatewayAbstraction.Interface) => Promise<unknown>;
    variables: Record<string, unknown>;
}

const reviewActionCases: ReviewActionCase[] = [
    {
        name: "getReview",
        field: "getReview",
        document: GET_REVIEW,
        data: createReviewWithFlagsDto(),
        run: gateway => gateway.getReview({ reviewId: "review-1" }),
        variables: { id: "review-1" }
    },
    {
        name: "listReviewStepCandidates",
        field: "listReviewStepCandidates",
        document: LIST_REVIEW_STEP_CANDIDATES,
        data: [CANDIDATE],
        run: gateway =>
            gateway.listReviewStepCandidates({ reviewId: "review-1", stepId: "step-1" }),
        variables: { reviewId: "review-1", stepId: "step-1" }
    },
    {
        name: "startStep",
        field: "startReviewStep",
        document: START_REVIEW_STEP,
        data: createReviewDto(),
        run: gateway => gateway.startStep({ reviewId: "review-1", stepId: "step-1" }),
        variables: { reviewId: "review-1", stepId: "step-1" }
    },
    {
        name: "takeOverStep",
        field: "takeOverReviewStep",
        document: TAKE_OVER_REVIEW_STEP,
        data: createReviewDto(),
        run: gateway => {
            return gateway.takeOverStep({
                reviewId: "review-1",
                stepId: "step-1",
                notifyPreviousOwner: true
            });
        },
        variables: { reviewId: "review-1", stepId: "step-1", notifyPreviousOwner: true }
    },
    {
        name: "reassignStep",
        field: "reassignReviewStep",
        document: REASSIGN_REVIEW_STEP,
        data: createReviewDto(),
        run: gateway => {
            return gateway.reassignStep({
                reviewId: "review-1",
                stepId: "step-1",
                userId: "user-9"
            });
        },
        variables: { reviewId: "review-1", stepId: "step-1", userId: "user-9" }
    },
    {
        name: "approveStep",
        field: "approveReviewStep",
        document: APPROVE_REVIEW_STEP,
        data: createReviewDto(),
        run: gateway => {
            return gateway.approveStep({ reviewId: "review-1", stepId: "step-1", comment: null });
        },
        variables: { reviewId: "review-1", stepId: "step-1", comment: null }
    },
    {
        name: "rejectStep",
        field: "rejectReviewStep",
        document: REJECT_REVIEW_STEP,
        data: createReviewDto(),
        run: gateway => {
            return gateway.rejectStep({
                reviewId: "review-1",
                stepId: "step-1",
                comment: "The headline is wrong."
            });
        },
        variables: { reviewId: "review-1", stepId: "step-1", comment: "The headline is wrong." }
    },
    {
        name: "cancelReview",
        field: "cancelReview",
        document: CANCEL_REVIEW,
        data: createReviewDto(),
        run: gateway => gateway.cancelReview({ reviewId: "review-1" }),
        variables: { reviewId: "review-1" }
    },
    {
        name: "restartStep",
        field: "restartReviewStep",
        document: RESTART_REVIEW_STEP,
        data: createReviewDto(),
        run: gateway => gateway.restartStep({ reviewId: "review-1", stepId: "step-1" }),
        variables: { reviewId: "review-1", stepId: "step-1" }
    },
    {
        name: "getStepRun",
        field: "getReviewStepRun",
        document: GET_REVIEW_STEP_RUN,
        data: createStepRunInfoDto(),
        run: gateway => {
            return gateway.getStepRun({
                reviewId: "review-1",
                stepId: "step-1",
                taskId: "task-1"
            });
        },
        variables: { reviewId: "review-1", stepId: "step-1", taskId: "task-1" }
    }
];

interface EnvelopeCase {
    method: ReviewAppGatewayOperation;
    run: (gateway: GatewayAbstraction.Interface) => Promise<unknown>;
}

const envelopeCases: EnvelopeCase[] = [
    { method: "listWorkflows", run: gateway => gateway.listWorkflows("cms") },
    { method: "listReviews", run: gateway => gateway.listReviews({ app: "cms", ...LIST_QUERY }) },
    ...namespaceCases.map((testCase): EnvelopeCase => {
        return {
            method: testCase.method,
            run: gateway => testCase.run(gateway, CMS_NAMESPACE)
        };
    })
];

// Missing data is an error for every operation except the two that answer `null` (R257).
const dataRequiredCases = envelopeCases.filter(testCase => {
    return testCase.method !== "getTargetReview";
});

describe("ReviewGateway", () => {
    let cms: FakeReviewAppGateway;
    let wb: FakeReviewAppGateway;
    let gateway: GatewayAbstraction.Interface;

    beforeEach(() => {
        client.execute.mockReset();
        cms = createFakeReviewAppGateway("cms", [CMS_NAMESPACE]);
        wb = createFakeReviewAppGateway("wb", [WB_NAMESPACE]);
        gateway = createGateway([cms, wb]);
    });

    describe("routing by namespace (R347, R348)", () => {
        it.each(namespaceCases)(
            "$method runs on the CMS gateway for a CMS namespace, with its old parameter",
            async testCase => {
                cms[testCase.method].mockResolvedValue({ data: testCase.data, error: null });

                const result = await testCase.run(gateway, CMS_NAMESPACE);

                expect(result).toEqual(testCase.data);
                expect(cms[testCase.method]).toHaveBeenCalledTimes(1);
                expect(cms[testCase.method].mock.calls[0]).toStrictEqual([
                    testCase.sent(CMS_NAMESPACE)
                ]);
                expect(wb[testCase.method]).not.toHaveBeenCalled();
            }
        );

        it.each(namespaceCases)(
            "$method runs on the WB gateway for the page namespace, with its old parameter",
            async testCase => {
                wb[testCase.method].mockResolvedValue({ data: testCase.data, error: null });

                const result = await testCase.run(gateway, WB_NAMESPACE);

                expect(result).toEqual(testCase.data);
                expect(wb[testCase.method]).toHaveBeenCalledTimes(1);
                expect(wb[testCase.method].mock.calls[0]).toStrictEqual([
                    testCase.sent(WB_NAMESPACE)
                ]);
                expect(cms[testCase.method]).not.toHaveBeenCalled();
            }
        );
    });

    describe("review actions on the workflows root", () => {
        it.each(reviewActionCases)(
            "$name posts its workflows document on the main client and unwraps the envelope",
            async testCase => {
                client.execute.mockResolvedValue({
                    workflows: { [testCase.field]: { data: testCase.data, error: null } }
                });

                const result = await testCase.run(gateway);

                expect(result).toEqual(testCase.data);
                expect(client.execute).toHaveBeenCalledTimes(1);
                expect(client.execute.mock.calls[0][0]).toEqual({
                    query: testCase.document,
                    variables: testCase.variables
                });
                expect(testCase.document).toContain(`workflows {`);
                expect(testCase.document).toContain(`${testCase.field}(`);
                expect(cms.listWorkflows).not.toHaveBeenCalled();
                expect(wb.listWorkflows).not.toHaveBeenCalled();
            }
        );

        it.each(reviewActionCases)(
            "$name turns an error envelope into a GatewayError with code, data and message",
            async testCase => {
                client.execute.mockResolvedValue({
                    workflows: { [testCase.field]: { data: null, error: ERROR } }
                });

                const failure = (await testCase.run(gateway).catch(error => error)) as GatewayError;

                expect(failure).toBeInstanceOf(GatewayError);
                expect(failure.code).toBe("Workflows/Review/StepNotCurrent");
                expect(failure.message).toBe("The step is not the current step.");
                expect(failure.data).toEqual({ reviewId: "review-1", stepId: "step-1" });
            }
        );

        it.each(reviewActionCases)(
            "$name throws a transport rejection as a GatewayError with the default code",
            async testCase => {
                client.execute.mockRejectedValue(new Error("Network down."));

                const failure = (await testCase.run(gateway).catch(error => error)) as GatewayError;

                expect(failure).toBeInstanceOf(GatewayError);
                expect(failure.code).toBe(GatewayError.DEFAULT_CODE);
                expect(failure.message).toBe("Network down.");
            }
        );

        it.each(reviewActionCases.filter(testCase => testCase.name !== "getStepRun"))(
            "$name throws when the server answers with neither data nor error",
            async testCase => {
                client.execute.mockResolvedValue({
                    workflows: { [testCase.field]: { data: null, error: null } }
                });

                const failure = (await testCase.run(gateway).catch(error => error)) as GatewayError;

                expect(failure).toBeInstanceOf(GatewayError);
                expect(failure.message).toBe("The request failed.");
                expect(failure.code).toBe(GatewayError.DEFAULT_CODE);
            }
        );
    });

    describe("routing by app (R348)", () => {
        it("lists the workflows of the given app and sends no parameter", async () => {
            wb.listWorkflows.mockResolvedValue({ data: [WORKFLOW], error: null });

            const result = await gateway.listWorkflows("wb");

            expect(result).toEqual([WORKFLOW]);
            expect(wb.listWorkflows.mock.calls[0]).toStrictEqual([]);
            expect(cms.listWorkflows).not.toHaveBeenCalled();
        });

        it("lists the reviews of the given app with the old parameter, and returns the data and the meta", async () => {
            const items = [createReviewWithFlagsDto()];
            cms.listReviews.mockResolvedValue({
                data: items,
                meta: { cursor: "cursor-2", hasMoreItems: true },
                error: null
            });

            const result = await gateway.listReviews({ app: "cms", ...LIST_QUERY });

            expect(result).toEqual({
                data: items,
                meta: { cursor: "cursor-2", hasMoreItems: true }
            });
            expect(cms.listReviews.mock.calls[0]).toStrictEqual([LIST_QUERY]);
            expect(wb.listReviews).not.toHaveBeenCalled();
        });

        it("returns a missing meta as null, untouched (the repository defaults it)", async () => {
            wb.listReviews.mockResolvedValue({ data: [], meta: null, error: null });

            const result = await gateway.listReviews({ app: "wb", ...LIST_QUERY });

            expect(result).toEqual({ data: [], meta: null });
        });
    });

    describe("list across apps (D1)", () => {
        it("runs the shared workflows query on the main client and calls no app gateway", async () => {
            const items = [
                createReviewWithFlagsDto(),
                createReviewWithFlagsDto({ review: createReviewDto({ model: WB_NAMESPACE }) })
            ];
            client.execute.mockResolvedValue({
                workflows: {
                    listReviewsAcrossApps: {
                        data: items,
                        meta: { cursor: null, hasMoreItems: false },
                        error: null
                    }
                }
            });

            const result = await gateway.listReviewsAcrossApps(ACROSS_APPS_QUERY);

            expect(result).toEqual({ data: items, meta: { cursor: null, hasMoreItems: false } });
            expect(client.execute).toHaveBeenCalledTimes(1);
            const request = client.execute.mock.calls[0][0];
            expect(request.query).toContain("listReviewsAcrossApps(");
            expect(request.query).toContain("contentTypeName");
            expect(request.variables).toEqual(ACROSS_APPS_QUERY);
            expect(cms.listReviews).not.toHaveBeenCalled();
            expect(wb.listReviews).not.toHaveBeenCalled();
        });

        it("throws the API's error as a GatewayError with its code and data", async () => {
            client.execute.mockResolvedValue({
                workflows: { listReviewsAcrossApps: { data: null, meta: null, error: ERROR } }
            });

            const failure = await gateway
                .listReviewsAcrossApps(ACROSS_APPS_QUERY)
                .catch(error => error);

            expect(failure).toBeInstanceOf(GatewayError);
            expect(failure.code).toBe(ERROR.code);
            expect(failure.data).toEqual(ERROR.data);
        });
    });

    describe("getApp", () => {
        it("answers the app of the gateway that claims the namespace", () => {
            expect(gateway.getApp(CMS_NAMESPACE)).toBe("cms");
            expect(gateway.getApp(WB_NAMESPACE)).toBe("wb");
        });

        it("throws a plain Error for a namespace no app claims (R361)", () => {
            const read = () => gateway.getApp("blog.post");

            expect(read).toThrow('No workflows app handles the namespace "blog.post".');
        });
    });

    describe("claims (R347, A114, A115)", () => {
        it("lets the first registered claimant win", async () => {
            const greedy = createFakeReviewAppGateway("wb", [CMS_NAMESPACE, WB_NAMESPACE]);
            const cmsFirst = createGateway([cms, greedy]);
            const greedyFirst = createGateway([greedy, cms]);
            cms.getTargetReview.mockResolvedValue({
                data: createReviewWithFlagsDto(),
                error: null
            });
            greedy.getTargetReview.mockResolvedValue({
                data: createReviewWithFlagsDto(),
                error: null
            });
            const target = { namespace: CMS_NAMESPACE, targetRevisionId: REVISION_ID };

            await cmsFirst.getTargetReview(target);
            expect(cms.getTargetReview).toHaveBeenCalledTimes(1);
            expect(greedy.getTargetReview).not.toHaveBeenCalled();

            await greedyFirst.getTargetReview(target);
            expect(greedy.getTargetReview).toHaveBeenCalledTimes(1);
            expect(cms.getTargetReview).toHaveBeenCalledTimes(1);
        });

        it("still routes when the same app is registered twice, and runs the operation once (A114)", async () => {
            const cmsAgain = createFakeReviewAppGateway("cms", [CMS_NAMESPACE]);
            const twice = createGateway([cms, cmsAgain, wb]);
            cms.getTargetReview.mockResolvedValue({
                data: createReviewWithFlagsDto(),
                error: null
            });
            cms.listWorkflows.mockResolvedValue({ data: [WORKFLOW], error: null });

            await twice.getTargetReview({
                namespace: CMS_NAMESPACE,
                targetRevisionId: REVISION_ID
            });
            await twice.listWorkflows("cms");

            expect(cms.getTargetReview).toHaveBeenCalledTimes(1);
            expect(cms.listWorkflows).toHaveBeenCalledTimes(1);
            expect(cmsAgain.getTargetReview).not.toHaveBeenCalled();
            expect(cmsAgain.listWorkflows).not.toHaveBeenCalled();
            expect(twice.getApp(WB_NAMESPACE)).toBe("wb");
        });

        it("rejects with a GatewayError for a namespace no app claims and calls no app gateway (R361)", async () => {
            const failure = await gateway
                .getTargetReview({ namespace: "blog.post", targetRevisionId: REVISION_ID })
                .catch(error => error);

            expect(failure).toBeInstanceOf(GatewayError);
            expect(failure.code).toBe(GatewayError.DEFAULT_CODE);
            expect(failure.message).toBe('No workflows app handles the namespace "blog.post".');
            expect(cms.getTargetReview).not.toHaveBeenCalled();
            expect(wb.getTargetReview).not.toHaveBeenCalled();
        });

        it("throws a GatewayError from getApp for a namespace no app claims", () => {
            expect(() => gateway.getApp("blog.post")).toThrow(GatewayError);
        });

        it("rejects with a GatewayError for an app nobody registered", async () => {
            const cmsOnly = createGateway([cms]);

            await expect(cmsOnly.listWorkflows("wb")).rejects.toBeInstanceOf(GatewayError);

            await expect(cmsOnly.listWorkflows("wb")).rejects.toThrow(
                'No workflows app is registered for "wb".'
            );
            await expect(cmsOnly.listReviews({ app: "wb", ...LIST_QUERY })).rejects.toThrow(
                'No workflows app is registered for "wb".'
            );
            expect(cms.listWorkflows).not.toHaveBeenCalled();
            expect(cms.listReviews).not.toHaveBeenCalled();
        });
    });

    describe("envelopes (R346)", () => {
        it.each(envelopeCases)(
            "$method turns an error envelope into a GatewayError with code, data and message",
            async testCase => {
                cms[testCase.method].mockResolvedValue({ data: null, meta: null, error: ERROR });

                const failure = (await testCase.run(gateway).catch(error => error)) as GatewayError;

                expect(failure).toBeInstanceOf(GatewayError);
                expect(failure.code).toBe("Workflows/Review/StepNotCurrent");
                expect(failure.message).toBe("The step is not the current step.");
                expect(failure.data).toEqual({ reviewId: "review-1", stepId: "step-1" });
            }
        );

        it.each(envelopeCases)(
            "$method falls back to the default code and message when the error carries none",
            async testCase => {
                cms[testCase.method].mockResolvedValue({
                    data: null,
                    meta: null,
                    error: { code: null, message: null, data: null }
                });

                const failure = (await testCase.run(gateway).catch(error => error)) as GatewayError;

                expect(failure).toBeInstanceOf(GatewayError);
                expect(failure.message).toBe("The operation failed.");
                expect(failure.code).toBe(GatewayError.DEFAULT_CODE);
                expect(failure.data).toBeUndefined();
            }
        );

        it.each(envelopeCases)(
            "$method throws a transport rejection as a GatewayError with the default code",
            async testCase => {
                cms[testCase.method].mockRejectedValue(new Error("Network down."));

                const failure = (await testCase.run(gateway).catch(error => error)) as GatewayError;

                expect(failure).toBeInstanceOf(GatewayError);
                expect(failure.code).toBe(GatewayError.DEFAULT_CODE);
                expect(failure.message).toBe("Network down.");
            }
        );

        it.each(dataRequiredCases)(
            "$method throws when the server answers with neither data nor error",
            async testCase => {
                cms[testCase.method].mockResolvedValue({ data: null, meta: null, error: null });

                const failure = (await testCase.run(gateway).catch(error => error)) as GatewayError;

                expect(failure).toBeInstanceOf(GatewayError);
                expect(failure.message).toBe("The request failed.");
                expect(failure.code).toBe(GatewayError.DEFAULT_CODE);
            }
        );

        it("answers null for a revision without a review (R346)", async () => {
            cms.getTargetReview.mockResolvedValue({ data: null, error: null });

            const result = await gateway.getTargetReview({
                namespace: CMS_NAMESPACE,
                targetRevisionId: REVISION_ID
            });

            expect(result).toBeNull();
        });

        it("answers null for a step run whose task is gone (R257, R346)", async () => {
            client.execute.mockResolvedValue({
                workflows: { getReviewStepRun: { data: null, error: null } }
            });

            const result = await gateway.getStepRun({
                reviewId: "review-1",
                stepId: "step-1",
                taskId: "task-1"
            });

            expect(result).toBeNull();
        });
    });
});
