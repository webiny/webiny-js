import type { Container } from "@webiny/feature/api";
import { Review } from "~/api/domain/review/Review.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import { StepRunner } from "~/api/features/stepRun/StepRunner/index.js";
import { AUTOMATION_STEP_ID } from "./stepRunReviews.js";
import { createAutomationStep } from "./TestAutomationDefinition.js";
import { ARTICLE_MODEL } from "./fixtures.js";
import { createWorkflow } from "./fixtures.js";
import { expectOk } from "./fixtures.js";
import { NOW } from "./fixtures.js";
import { requester } from "./fixtures.js";
import { targetContext } from "./fixtures.js";
import { toSaveData } from "./fixtures.js";

export const FAKE_STEP_TYPE = "fake-runner";

export const fakeActor: Actor = {
    type: "ai",
    id: requester.id,
    displayName: requester.displayName
};

export interface TestStepRunnerOptions {
    type?: string;
    singleRun?: boolean;
    failureReasons?: Partial<StepRunner.FailureReasons>;
    maxIterations?: number;
}

export class TestStepRunner implements StepRunner.Interface {
    public readonly type: string;
    public readonly singleRun: boolean;
    public readonly failureReasons: StepRunner.FailureReasons;
    public readonly runCalls: StepRunner.Params[] = [];
    public runImpl: (params: StepRunner.Params) => Promise<StepRunner.Outcome> = async () => {
        return { type: "approved", comment: "Looks good." };
    };
    private readonly maxIterations: number;

    public constructor(options: TestStepRunnerOptions = {}) {
        this.type = options.type ?? FAKE_STEP_TYPE;
        this.singleRun = options.singleRun ?? false;
        this.maxIterations = options.maxIterations ?? 3;
        this.failureReasons = {
            error: "The fake step failed.",
            aborted: "The fake step was aborted.",
            stuck: "The fake step ended without a result.",
            ...options.failureReasons
        };
    }

    public maxIterationsReason(step: ReviewStep): string {
        return `The fake step "${step.id}" did not finish in ${this.maxIterations} iterations.`;
    }

    public getActor(): Actor {
        return fakeActor;
    }

    public async run(params: StepRunner.Params): Promise<StepRunner.Outcome> {
        this.runCalls.push(params);
        return this.runImpl(params);
    }
}

export const registerTestStepRunner = (container: Container, runner: TestStepRunner): void => {
    container.registerInstance(StepRunner, runner as StepRunner.Interface);
};

export const createFakeStepReview = (
    taskId: string | null = "task-1",
    type: string = FAKE_STEP_TYPE
): ReviewData => {
    const workflow = createWorkflow({
        steps: [createAutomationStep({ id: AUTOMATION_STEP_ID, title: "Check links" })]
    });
    const review = expectOk(
        Review.request({
            id: "review-1",
            workflow,
            model: ARTICLE_MODEL,
            targetId: "article-1",
            targetRevisionId: "article-1#0001",
            title: "Article 1",
            targetContext,
            picks: [],
            requester,
            now: NOW
        })
    );
    expectOk(review.reachRun({ actor: requester, owner: fakeActor, taskId, now: NOW }));
    const data = toSaveData(review);
    data.steps[0].type = type;
    data.steps[0].config = {};
    data.currentStepType = type;
    return data;
};
