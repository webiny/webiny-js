import { RoutingCandidateOrder } from "~/api/domain/routing/RoutingCandidateOrder.js";
import { Result } from "@webiny/feature/api";
import { AssignmentRepository } from "~/api/domain/assignment/abstractions/AssignmentRepository.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { WorkflowRepository } from "~/api/domain/workflow/abstractions/WorkflowRepository.js";
import { RoutingDependencyError } from "~/api/domain/routing/errors.js";
import { WorkflowModelParserService } from "~/api/features/model/WorkflowModelParserService/index.js";
import { RoutingStrategyService as Abstraction } from "./abstractions.js";

const WORKFLOW_PAGE_SIZE = 100;
const MAX_TIE_HISTORY_PAGES = 5;

type AssignmentListPage = Awaited<ReturnType<AssignmentRepository.Interface["list"]>>;
type WorkflowListPage = Awaited<ReturnType<WorkflowRepository.Interface["list"]>>;

class RoutingStrategyServiceImpl implements Abstraction.Interface {
    public constructor(
        private assignments: AssignmentRepository.Interface,
        private reviews: ReviewRepository.Interface,
        private workflows: WorkflowRepository.Interface,
        private modelParser: WorkflowModelParserService.Interface
    ) {}

    public async order(params: Abstraction.OrderParams): Abstraction.Return {
        if (params.candidates.length === 0) {
            return Result.ok([]);
        }

        if (params.strategy === "roundRobin") {
            let lastAssigneeId: string | null = null;
            if (params.workflowId) {
                const latest = await this.assignments.list({
                    where: {
                        workflowId: params.workflowId,
                        stepId: params.stepId,
                        kind: "outcome",
                        hasUser: true
                    },
                    limit: 1
                });
                if (latest.isFail()) {
                    return Result.fail(new RoutingDependencyError(latest.error));
                }
                lastAssigneeId = latest.value.items[0]?.userId ?? null;
            }
            return Result.ok(
                RoutingCandidateOrder.of(params.candidates).roundRobin(lastAssigneeId)
            );
        }

        const app = this.modelParser.parse(params.model)?.app ?? null;
        const candidateIds = params.candidates.map(candidate => candidate.id);
        const owned = await this.reviews.listInReviewByOwners(candidateIds);
        if (owned.isFail()) {
            return Result.fail(new RoutingDependencyError(owned.error));
        }
        const loads = new Map<string, number>();
        for (const review of owned.value) {
            if (
                !review.currentOwnerId ||
                review.id === params.reviewId ||
                !app ||
                this.modelParser.parse(review.model)?.app !== app
            ) {
                continue;
            }
            loads.set(review.currentOwnerId, (loads.get(review.currentOwnerId) ?? 0) + 1);
        }

        const lowestLoad = Math.min(...candidateIds.map(id => loads.get(id) ?? 0));
        const tiedIds = candidateIds.filter(id => (loads.get(id) ?? 0) === lowestLoad);
        const lastAssignedOn = new Map<string, string>();
        if (app && tiedIds.length > 1) {
            const workflowIds: string[] = [];
            let workflowsAfter: string | null = null;
            do {
                // oxlint-disable-next-line no-await-in-loop -- one query per page of workflows.
                const page: WorkflowListPage = await this.workflows.list({
                    limit: WORKFLOW_PAGE_SIZE,
                    after: workflowsAfter
                });
                if (page.isFail()) {
                    return Result.fail(new RoutingDependencyError(page.error));
                }
                for (const workflow of page.value.items) {
                    const sameApp =
                        workflow.models.length > 0 &&
                        workflow.models.every(model => this.modelParser.parse(model)?.app === app);
                    if (sameApp) {
                        workflowIds.push(workflow.id);
                    }
                }
                const { meta } = page.value;
                const next = meta.hasMoreItems ? meta.cursor : null;
                workflowsAfter = next && next !== workflowsAfter ? next : null;
            } while (workflowsAfter);

            if (workflowIds.length > 0) {
                const tiedCount = new Set(tiedIds).size;
                let recordsAfter: string | null = null;
                let pagesRead = 0;
                do {
                    // oxlint-disable-next-line no-await-in-loop -- one query per page of the tied candidates' records.
                    const page: AssignmentListPage = await this.assignments.list({
                        where: {
                            userId_in: tiedIds,
                            workflowId_in: workflowIds,
                            kind: "outcome"
                        },
                        after: recordsAfter
                    });
                    if (page.isFail()) {
                        return Result.fail(new RoutingDependencyError(page.error));
                    }
                    for (const record of page.value.items) {
                        if (record.userId && !lastAssignedOn.has(record.userId)) {
                            lastAssignedOn.set(record.userId, record.assignedOn);
                        }
                    }
                    pagesRead++;
                    const { meta } = page.value;
                    const next = meta.hasMoreItems ? meta.cursor : null;
                    const done =
                        lastAssignedOn.size === tiedCount || pagesRead >= MAX_TIE_HISTORY_PAGES;
                    recordsAfter = !done && next && next !== recordsAfter ? next : null;
                } while (recordsAfter);
            }
        }

        const order = RoutingCandidateOrder.of(params.candidates);
        return Result.ok(order.leastLoaded(loads, lastAssignedOn));
    }
}

export const RoutingStrategyService = Abstraction.createImplementation({
    implementation: RoutingStrategyServiceImpl,
    dependencies: [
        AssignmentRepository,
        ReviewRepository,
        WorkflowRepository,
        WorkflowModelParserService
    ]
});
