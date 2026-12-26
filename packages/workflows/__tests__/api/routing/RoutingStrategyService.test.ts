import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/api";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { createWorkflowValues } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { assignmentRecord } from "~tests/api/__helpers/routingSeeds.js";
import { inReviewData } from "~tests/api/__helpers/routingSeeds.js";
import { AssignmentRepository } from "~/api/domain/assignment/abstractions/AssignmentRepository.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { WorkflowRepository } from "~/api/domain/workflow/abstractions/WorkflowRepository.js";
import type { RoutingStrategyName } from "~/api/domain/routing/types.js";
import type { RoutingUser } from "~/api/domain/routing/types.js";
import { RoutingStrategyService } from "~/api/features/routing/RoutingStrategyService/index.js";

const ANNA = { id: "user-anna", displayName: "Anna" };
const BOB = { id: "user-bob", displayName: "Bob" };
const CARA = { id: "user-cara", displayName: "Cara" };
const CANDIDATES: RoutingUser[] = [ANNA, BOB, CARA];

const assignmentListCalls: AssignmentRepository.ListParams[] = [];

interface ListPaging {
    limit: number | null;
}

const listPaging: ListPaging = { limit: null };

class RecordingAssignmentListImpl implements AssignmentRepository.Interface {
    public constructor(private decoratee: AssignmentRepository.Interface) {}

    public create(
        values: Parameters<AssignmentRepository.Interface["create"]>[0]
    ): ReturnType<AssignmentRepository.Interface["create"]> {
        return this.decoratee.create(values);
    }

    public list(
        params: AssignmentRepository.ListParams
    ): ReturnType<AssignmentRepository.Interface["list"]> {
        assignmentListCalls.push(structuredClone(params));
        return this.decoratee.list(
            listPaging.limit === null ? params : { ...params, limit: listPaging.limit }
        );
    }

    public deleteMany(ids: string[]): ReturnType<AssignmentRepository.Interface["deleteMany"]> {
        return this.decoratee.deleteMany(ids);
    }
}

class EndlessAnnaBobHistoryImpl extends RecordingAssignmentListImpl {
    public override async list(
        params: AssignmentRepository.ListParams
    ): ReturnType<AssignmentRepository.Interface["list"]> {
        assignmentListCalls.push(structuredClone(params));
        const page = params.after ? Number(params.after) : 0;
        const items = Array.from({ length: 100 }, (_, index) => ({
            ...assignmentRecord({
                userId: index % 2 === 0 ? ANNA.id : BOB.id,
                source: "leastLoaded",
                assignedOn: new Date(
                    Date.UTC(2026, 9, 9) - (page * 100 + index) * 1000
                ).toISOString()
            }),
            id: `record-${page}-${index}`
        }));
        return Result.ok({
            items,
            meta: {
                cursor: String(page + 1),
                hasMoreItems: true,
                totalCount: Number.MAX_SAFE_INTEGER
            }
        });
    }
}

const createStrategyContext = async (
    decorator: typeof RecordingAssignmentListImpl = RecordingAssignmentListImpl
) => {
    assignmentListCalls.length = 0;
    listPaging.limit = null;
    const { context } = await createContextHandler({
        setup: container => {
            container.registerDecorator(
                AssignmentRepository.createDecorator({
                    decorator,
                    dependencies: []
                })
            );
        }
    });
    const strategies = context.container.resolve(RoutingStrategyService);
    const order = async (
        strategy: RoutingStrategyName,
        model = ARTICLE_MODEL,
        workflowId: string | null = "workflow-1",
        reviewId: string | null = "review-routed"
    ): Promise<string[]> => {
        const ordered = await strategies.order({
            strategy,
            candidates: CANDIDATES,
            model,
            workflowId,
            reviewId,
            stepId: "legal"
        });
        return expectOk(ordered).map(user => user.id);
    };
    return {
        order,
        assignments: context.container.resolve(AssignmentRepository),
        reviews: context.container.resolve(ReviewRepository),
        workflows: context.container.resolve(WorkflowRepository)
    };
};

describe("RoutingStrategyService: round robin", () => {
    it("starts with the first candidate without history or without a stored workflow", async () => {
        const { order } = await createStrategyContext();

        expect(await order("roundRobin")).toEqual([ANNA.id, BOB.id, CARA.id]);
        expect(await order("roundRobin", ARTICLE_MODEL, null)).toEqual([ANNA.id, BOB.id, CARA.id]);
    });

    it("asks the candidate after the latest assignee of the workflow step first", async () => {
        const { order, assignments } = await createStrategyContext();
        const seeds = [
            assignmentRecord({ userId: BOB.id, source: "roundRobin" }),
            assignmentRecord({
                userId: CARA.id,
                source: "roundRobin",
                kind: "skip",
                reason: "Cannot read this content.",
                assignedOn: "2026-10-09T11:00:00.000Z"
            }),
            assignmentRecord({ assignedOn: "2026-10-09T12:00:00.000Z" }),
            assignmentRecord({
                userId: ANNA.id,
                stepId: "editorial",
                source: "roundRobin",
                assignedOn: "2026-10-09T13:00:00.000Z"
            }),
            assignmentRecord({
                userId: CARA.id,
                workflowId: "workflow-2",
                source: "roundRobin",
                assignedOn: "2026-10-09T14:00:00.000Z"
            })
        ];
        for (const seed of seeds) {
            expectOk(await assignments.create(seed));
        }

        expect(await order("roundRobin")).toEqual([CARA.id, ANNA.id, BOB.id]);
    });

    it("finds the latest assignee behind more than a page of pool outcomes", async () => {
        const { order, assignments } = await createStrategyContext();
        listPaging.limit = 2;
        expectOk(
            await assignments.create(
                assignmentRecord({
                    userId: ANNA.id,
                    source: "roundRobin",
                    assignedOn: "2026-10-09T09:00:00.000Z"
                })
            )
        );
        for (const second of ["00", "01", "02"]) {
            expectOk(
                await assignments.create(
                    assignmentRecord({ assignedOn: `2026-10-09T10:00:${second}.000Z` })
                )
            );
        }
        assignmentListCalls.length = 0;

        expect(await order("roundRobin")).toEqual([BOB.id, CARA.id, ANNA.id]);
        expect(assignmentListCalls).toHaveLength(1);
    });

    it("counts take over outcomes and keeps the position of a former candidate", async () => {
        const { order, assignments } = await createStrategyContext();
        expectOk(
            await assignments.create(assignmentRecord({ userId: CARA.id, source: "poolStart" }))
        );
        expectOk(
            await assignments.create(
                assignmentRecord({
                    userId: "user-bea",
                    source: "takeOver",
                    by: { type: "user", id: "user-bea", displayName: "Bea" },
                    assignedOn: "2026-10-09T11:00:00.000Z"
                })
            )
        );

        expect(await order("roundRobin")).toEqual([BOB.id, CARA.id, ANNA.id]);
    });

    it("wraps around after the last candidate", async () => {
        const { order, assignments } = await createStrategyContext();
        expectOk(
            await assignments.create(assignmentRecord({ userId: CARA.id, source: "reassign" }))
        );

        expect(await order("roundRobin")).toEqual([ANNA.id, BOB.id, CARA.id]);
    });
});

describe("RoutingStrategyService: least loaded", () => {
    it("orders by in-review load counted per app", async () => {
        const { order, reviews } = await createStrategyContext();
        const seeds = [
            inReviewData("review-a1", ANNA.id, "cms.article"),
            inReviewData("review-a2", ANNA.id, "cms.blog"),
            inReviewData("review-b1", BOB.id, "cms.article"),
            inReviewData("review-b2", BOB.id, "wb.page"),
            inReviewData("review-b3", BOB.id, "wb.page"),
            inReviewData("review-b4", BOB.id, "wb.page"),
            { ...inReviewData("review-c1", CARA.id, "cms.article"), isActive: false }
        ];
        for (const seed of seeds) {
            expectOk(await reviews.create(seed));
        }

        expect(await order("leastLoaded", "cms.article")).toEqual([CARA.id, BOB.id, ANNA.id]);
        expect(await order("leastLoaded", "wb.page")).toEqual([ANNA.id, CARA.id, BOB.id]);
    });

    it("breaks ties by the least recent assignment in the same app's workflows", async () => {
        const { order, assignments, workflows } = await createStrategyContext();
        expectOk(await workflows.create(createWorkflowValues({ id: "workflow-1" })));
        expectOk(
            await workflows.create(
                createWorkflowValues({ id: "workflow-blog", name: "Blog", models: ["cms.blog"] })
            )
        );
        expectOk(
            await workflows.create(
                createWorkflowValues({ id: "workflow-wb", name: "Pages", models: ["wb.page"] })
            )
        );
        const seeds = [
            assignmentRecord({
                userId: ANNA.id,
                source: "leastLoaded",
                assignedOn: "2026-10-09T08:00:00.000Z"
            }),
            assignmentRecord({
                userId: ANNA.id,
                source: "leastLoaded",
                assignedOn: "2026-10-09T11:00:00.000Z"
            }),
            assignmentRecord({
                userId: BOB.id,
                workflowId: "workflow-blog",
                source: "picked",
                assignedOn: "2026-10-09T10:00:00.000Z"
            }),
            assignmentRecord({
                userId: CARA.id,
                workflowId: "workflow-wb",
                source: "picked",
                assignedOn: "2026-10-09T12:00:00.000Z"
            }),
            assignmentRecord({
                userId: CARA.id,
                source: "leastLoaded",
                kind: "skip",
                reason: "Cannot read this content.",
                assignedOn: "2026-10-09T13:00:00.000Z"
            })
        ];
        for (const seed of seeds) {
            expectOk(await assignments.create(seed));
        }

        expect(await order("leastLoaded", "cms.article")).toEqual([CARA.id, BOB.id, ANNA.id]);
    });

    it("does not count the review being routed as load", async () => {
        const { order, reviews } = await createStrategyContext();
        expectOk(await reviews.create(inReviewData("review-routed", ANNA.id, "cms.article")));
        expectOk(await reviews.create(inReviewData("review-b1", BOB.id, "cms.article")));

        expect(await order("leastLoaded", "cms.article")).toEqual([ANNA.id, CARA.id, BOB.id]);
        expect(await order("leastLoaded", "cms.article", "workflow-1", null)).toEqual([
            CARA.id,
            ANNA.id,
            BOB.id
        ]);
    });

    it("reads the latest outcomes of the candidates tied at the lowest load only, with one list", async () => {
        const { order, assignments, reviews, workflows } = await createStrategyContext();
        expectOk(await workflows.create(createWorkflowValues({ id: "workflow-1" })));
        expectOk(await reviews.create(inReviewData("review-c1", CARA.id, "cms.article")));
        const seeds = [
            assignmentRecord({
                userId: ANNA.id,
                source: "leastLoaded",
                assignedOn: "2026-10-09T08:00:00.000Z"
            }),
            assignmentRecord({
                userId: ANNA.id,
                source: "leastLoaded",
                assignedOn: "2026-10-09T11:00:00.000Z"
            })
        ];
        for (const seed of seeds) {
            expectOk(await assignments.create(seed));
        }
        assignmentListCalls.length = 0;

        expect(await order("leastLoaded", "cms.article")).toEqual([BOB.id, ANNA.id, CARA.id]);
        expect(assignmentListCalls).toEqual([
            {
                where: {
                    userId_in: [ANNA.id, BOB.id],
                    workflowId_in: ["workflow-1"],
                    kind: "outcome"
                },
                after: null
            }
        ]);
    });

    it("lists the history of any number of tied candidates once", async () => {
        const { order, assignments, workflows } = await createStrategyContext();
        expectOk(await workflows.create(createWorkflowValues({ id: "workflow-1" })));
        const latestHour: Record<string, number> = { [ANNA.id]: 15, [BOB.id]: 11, [CARA.id]: 13 };
        for (const candidate of CANDIDATES) {
            for (let hour = 8; hour <= latestHour[candidate.id]; hour++) {
                expectOk(
                    await assignments.create(
                        assignmentRecord({
                            userId: candidate.id,
                            source: "leastLoaded",
                            assignedOn: `2026-10-09T${String(hour).padStart(2, "0")}:00:00.000Z`
                        })
                    )
                );
            }
        }
        assignmentListCalls.length = 0;

        expect(await order("leastLoaded", "cms.article")).toEqual([BOB.id, CARA.id, ANNA.id]);
        expect(assignmentListCalls).toHaveLength(1);
    });

    it("pages through the history until every tied candidate is found", async () => {
        const { order, assignments, workflows } = await createStrategyContext();
        listPaging.limit = 2;
        expectOk(await workflows.create(createWorkflowValues({ id: "workflow-1" })));
        expectOk(
            await assignments.create(
                assignmentRecord({
                    userId: CARA.id,
                    source: "leastLoaded",
                    assignedOn: "2026-10-09T07:00:00.000Z"
                })
            )
        );
        for (const [index, userId] of [BOB.id, ANNA.id, BOB.id, ANNA.id].entries()) {
            expectOk(
                await assignments.create(
                    assignmentRecord({
                        userId,
                        source: "leastLoaded",
                        assignedOn: `2026-10-09T10:00:0${index}.000Z`
                    })
                )
            );
        }
        assignmentListCalls.length = 0;

        expect(await order("leastLoaded", "cms.article")).toEqual([CARA.id, BOB.id, ANNA.id]);
        expect(assignmentListCalls).toHaveLength(3);
    });

    it("stops reading the history after five pages and counts an unfound candidate as never assigned", async () => {
        const { order, workflows } = await createStrategyContext(EndlessAnnaBobHistoryImpl);
        expectOk(await workflows.create(createWorkflowValues({ id: "workflow-1" })));

        expect(await order("leastLoaded", "cms.article")).toEqual([CARA.id, BOB.id, ANNA.id]);
        expect(assignmentListCalls.map(call => call.after)).toEqual([null, "1", "2", "3", "4"]);
    });

    it("reads no history when one candidate has the lowest load", async () => {
        const { order, reviews } = await createStrategyContext();
        expectOk(await reviews.create(inReviewData("review-a1", ANNA.id, "cms.article")));
        expectOk(await reviews.create(inReviewData("review-b1", BOB.id, "cms.article")));

        expect(await order("leastLoaded", "cms.article")).toEqual([CARA.id, ANNA.id, BOB.id]);
        expect(assignmentListCalls).toEqual([]);
    });
});
