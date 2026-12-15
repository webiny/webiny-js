// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewDtoMapper } from "./ReviewDtoMapper.js";
import { createBlockingReviewDto } from "~/admin/review/testing/reviewFixtures.js";
import { createActorDto } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewDto } from "~/admin/review/testing/reviewFixtures.js";
import { createStepDto } from "~/admin/review/testing/reviewFixtures.js";
import { T0 } from "~/admin/review/testing/reviewFixtures.js";
import { T1 } from "~/admin/review/testing/reviewFixtures.js";
import { T2 } from "~/admin/review/testing/reviewFixtures.js";
import { T3 } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlagsDto } from "~/admin/review/testing/reviewFixtures.js";
import { createViewerFlagsDto } from "~/admin/review/testing/reviewFixtures.js";
import { createStepRunInfoDto } from "~/admin/review/testing/reviewFixtures.js";
import type { ReviewDto } from "./dto.js";
import type { ReviewStepDto } from "./dto.js";
import type { WorkflowDto } from "./dto.js";
import type { WorkflowStepDto } from "./dto.js";
import { StepRunTaskStatus } from "~/shared/review/StepRunTaskStatus.js";

describe("ReviewDtoMapper.blockingReview", () => {
    it("maps the eight fields of a review in progress", () => {
        const review = ReviewDtoMapper.blockingReview(
            createBlockingReviewDto({
                reviewId: "review-4",
                model: "cms.article",
                targetId: "entry-4",
                targetRevisionId: "entry-4#0003",
                title: "Launch article",
                stepPosition: 2,
                stepCount: 3,
                stepName: "Legal sign-off"
            })
        );

        expect(review).toEqual({
            reviewId: "review-4",
            model: "cms.article",
            targetId: "entry-4",
            targetRevisionId: "entry-4#0003",
            title: "Launch article",
            stepPosition: 2,
            stepCount: 3,
            stepName: "Legal sign-off"
        });
    });
});

describe("ReviewDtoMapper.review", () => {
    it("maps every field of a fully populated review", () => {
        const owner = createActorDto({ id: "user-7", displayName: "Edsger Dijkstra" });
        const assigner = createActorDto({
            type: "automation",
            id: "auto-1",
            displayName: "Router"
        });
        const step: ReviewStepDto = createStepDto({
            id: "step-1",
            title: "Draft check",
            color: "#eb5757",
            description: "Check the draft.",
            type: "review",
            typeTitle: "Reviewing",
            state: "approved",
            owner,
            comment: "Looks good.",
            pickedUserId: "user-7",
            candidateTeamIds: ["team-1", "team-2"],
            candidateTeams: [
                { id: "team-1", name: "Editors" },
                { id: "team-2", name: "Legal" }
            ],
            assignmentSource: "pick",
            assignment: {
                source: "pick",
                ruleId: "rule-1",
                reason: "Picked by the requester.",
                by: assigner
            },
            reachedOn: T1,
            startedOn: T1,
            finishedOn: T2,
            taskId: "task-1",
            runs: [
                {
                    taskId: "task-0",
                    startedOn: T0,
                    finishedOn: T1,
                    outcome: "failed",
                    reason: "Timed out."
                }
            ],
            issues: [
                {
                    fieldPath: "values.title",
                    severity: "warning",
                    message: "Too long.",
                    suggestion: "Shorten it."
                }
            ],
            assignments: [
                {
                    id: "assignment-1",
                    kind: "skip",
                    userId: "user-9",
                    userDisplayName: "Pat Kim",
                    assignedOn: T1,
                    source: "strategy",
                    ruleId: "rule-2",
                    by: assigner,
                    reason: "On leave."
                }
            ]
        });
        const dto = createReviewDto({
            steps: [step],
            currentStepId: "step-1",
            currentStepState: "approved",
            currentStepType: "review",
            currentOwnerId: "user-7"
        });

        const review = ReviewDtoMapper.review(dto);

        expect(review).toEqual({
            id: "review-1",
            workflowId: "workflow-1",
            namespace: "cms.article",
            targetId: "entry-1",
            targetRevisionId: "entry-1#0001",
            title: "Launch article",
            isActive: true,
            state: "inProgress",
            currentStepId: "step-1",
            currentStepType: "review",
            currentOwnerId: "user-7",
            currentStepState: "approved",
            currentCandidateTeamIds: ["team-1"],
            targetContext: {
                folder: { id: "folder-1", type: "FmCmsEntry" },
                modelId: "article",
                contentTypeName: "Article",
                title: "Launch article",
                author: { id: "user-2", displayName: "Grace Hopper" }
            },
            workflowName: "Editorial",
            steps: [
                {
                    id: "step-1",
                    title: "Draft check",
                    color: "#eb5757",
                    description: "Check the draft.",
                    type: "review",
                    typeTitle: "Reviewing",
                    state: "approved",
                    owner: {
                        type: "user",
                        id: "user-7",
                        displayName: "Edsger Dijkstra",
                        identityType: "admin"
                    },
                    comment: "Looks good.",
                    pickedUserId: "user-7",
                    candidateTeamIds: ["team-1", "team-2"],
                    candidateTeams: [
                        { id: "team-1", name: "Editors" },
                        { id: "team-2", name: "Legal" }
                    ],
                    assignmentSource: "pick",
                    assignment: {
                        source: "pick",
                        ruleId: "rule-1",
                        reason: "Picked by the requester.",
                        by: {
                            type: "automation",
                            id: "auto-1",
                            displayName: "Router",
                            identityType: "admin"
                        }
                    },
                    reachedOn: T1,
                    startedOn: T1,
                    finishedOn: T2,
                    taskId: "task-1",
                    runs: [
                        {
                            taskId: "task-0",
                            startedOn: T0,
                            finishedOn: T1,
                            outcome: "failed",
                            reason: "Timed out."
                        }
                    ],
                    issues: [
                        {
                            fieldPath: "values.title",
                            severity: "warning",
                            message: "Too long.",
                            suggestion: "Shorten it."
                        }
                    ],
                    assignments: [
                        {
                            id: "assignment-1",
                            kind: "skip",
                            userId: "user-9",
                            userDisplayName: "Pat Kim",
                            assignedOn: T1,
                            source: "strategy",
                            ruleId: "rule-2",
                            by: {
                                type: "automation",
                                id: "auto-1",
                                displayName: "Router",
                                identityType: "admin"
                            },
                            reason: "On leave."
                        }
                    ]
                }
            ],
            createdBy: {
                type: "user",
                id: "user-2",
                displayName: "Grace Hopper",
                identityType: "admin"
            },
            cancelledBy: null,
            overriddenBy: null,
            overriddenOn: null,
            createdOn: T0,
            savedOn: T3,
            lastChangedOn: T3
        });
    });

    it("renames model to namespace and workflow.name to workflowName", () => {
        const review = ReviewDtoMapper.review(
            createReviewDto({
                model: "wb.page",
                workflow: { name: "Page flow", models: ["wb.page"] }
            })
        );

        expect(review.namespace).toBe("wb.page");
        expect(review.workflowName).toBe("Page flow");
    });

    it("keeps candidateTeams as received and defaults an absent list to empty", () => {
        const withTeams = ReviewDtoMapper.review(
            createReviewDto({
                steps: [
                    createStepDto({
                        candidateTeams: [{ id: "team-9", name: "Press" }]
                    })
                ]
            })
        );
        const step = createStepDto();
        const withoutTeams = ReviewDtoMapper.review(
            createReviewDto({
                steps: [
                    {
                        ...step,
                        candidateTeams: undefined as unknown as ReviewStepDto["candidateTeams"]
                    }
                ]
            })
        );

        expect(withTeams.steps[0].candidateTeams).toEqual([{ id: "team-9", name: "Press" }]);
        expect(withoutTeams.steps[0].candidateTeams).toEqual([]);
    });

    it("maps nulls: no folder, no owner, no assignment, no timestamps, no comment", () => {
        const review = ReviewDtoMapper.review(
            createReviewDto({
                state: "cancelled",
                isActive: false,
                currentStepId: null,
                currentStepState: null,
                currentStepType: null,
                currentOwnerId: null,
                targetContext: {
                    folder: null,
                    modelId: "article",
                    contentTypeName: null,
                    title: "Launch article",
                    author: { id: "user-2", displayName: "Grace Hopper" }
                },
                steps: [
                    createStepDto({
                        description: null,
                        owner: null,
                        assignmentSource: null,
                        assignment: null,
                        reachedOn: null,
                        startedOn: null,
                        finishedOn: null
                    })
                ]
            })
        );

        expect(review.currentStepId).toBeNull();
        expect(review.currentStepState).toBeNull();
        expect(review.currentStepType).toBeNull();
        expect(review.currentOwnerId).toBeNull();
        expect(review.targetContext.folder).toBeNull();
        expect(review.targetContext.contentTypeName).toBeNull();
        const step = review.steps[0];
        expect(step.description).toBeNull();
        expect(step.owner).toBeNull();
        expect(step.comment).toBeNull();
        expect(step.pickedUserId).toBeNull();
        expect(step.assignmentSource).toBeNull();
        expect(step.assignment).toBeNull();
        expect(step.reachedOn).toBeNull();
        expect(step.startedOn).toBeNull();
        expect(step.finishedOn).toBeNull();
        expect(step.taskId).toBeNull();
    });

    it("maps cancelledBy to an actor and an absent cancelledBy to null (R252)", () => {
        const cancelled = ReviewDtoMapper.review(
            createReviewDto({
                state: "cancelled",
                isActive: false,
                cancelledBy: createActorDto({ id: "user-5", displayName: "Nina Cole" })
            })
        );
        const running = ReviewDtoMapper.review(createReviewDto());
        const withoutField = ReviewDtoMapper.review({
            ...createReviewDto(),
            cancelledBy: undefined as unknown as ReviewDto["cancelledBy"]
        });

        expect(cancelled.cancelledBy).toEqual({
            type: "user",
            id: "user-5",
            displayName: "Nina Cole",
            identityType: "admin"
        });
        expect(running.cancelledBy).toBeNull();
        expect(withoutField.cancelledBy).toBeNull();
    });

    it("keeps the skipped person's display name and maps an absent one to null (R251)", () => {
        const entry = {
            id: "assignment-1",
            kind: "skip" as const,
            userId: "user-9",
            assignedOn: T1,
            source: "strategy",
            ruleId: null,
            by: null,
            reason: "On leave."
        };
        const review = ReviewDtoMapper.review(
            createReviewDto({
                steps: [
                    createStepDto({
                        assignments: [
                            { ...entry, userDisplayName: "Pat Kim" },
                            {
                                ...entry,
                                id: "assignment-2",
                                userDisplayName: undefined as unknown as string | null
                            },
                            { ...entry, id: "assignment-3", userDisplayName: null }
                        ]
                    })
                ]
            })
        );

        const names = review.steps[0].assignments?.map(item => item.userDisplayName);
        expect(names).toEqual(["Pat Kim", null, null]);
    });

    it("maps absent assignments (a list selection) to null and an empty log to an empty array", () => {
        const onList = ReviewDtoMapper.review(createReviewDto({ steps: [createStepDto()] }));
        const onSingle = ReviewDtoMapper.review(
            createReviewDto({ steps: [createStepDto({ assignments: [] })] })
        );

        expect(onList.steps[0].assignments).toBeNull();
        expect(onSingle.steps[0].assignments).toEqual([]);
    });

    it("maps an actor without an identity type to null", () => {
        const actor = createActorDto({ identityType: null });
        const review = ReviewDtoMapper.review(createReviewDto({ createdBy: actor }));

        expect(review.createdBy.identityType).toBeNull();
    });
});

describe("ReviewDtoMapper.reviewWithFlags", () => {
    it("maps the review and keeps every viewer flag", () => {
        const dto = createReviewWithFlagsDto({
            review: createReviewDto({ id: "review-9" }),
            flags: createViewerFlagsDto({
                canStart: false,
                canTakeOver: true,
                canApprove: true,
                canReject: true,
                canCancel: false,
                canReassign: true,
                canRestart: true
            })
        });

        const result = ReviewDtoMapper.reviewWithFlags(dto);

        expect(result.review.id).toBe("review-9");
        expect(result.review.namespace).toBe("cms.article");
        expect(result.flags).toEqual({
            canStart: false,
            canTakeOver: true,
            canApprove: true,
            canReject: true,
            canCancel: false,
            canReassign: true,
            canRestart: true
        });
    });
});

describe("ReviewDtoMapper.stepCandidate", () => {
    it("maps an eligible candidate", () => {
        const candidate = ReviewDtoMapper.stepCandidate({
            id: "user-1",
            displayName: "Ada Lovelace",
            excluded: false,
            excludedReason: null,
            teams: ["Marketing", "Authors"]
        });

        expect(candidate).toEqual({
            id: "user-1",
            displayName: "Ada Lovelace",
            teamNames: ["Marketing", "Authors"],
            excluded: false,
            excludedReason: null
        });
    });

    it("keeps the excluded reason", () => {
        const candidate = ReviewDtoMapper.stepCandidate({
            id: "user-2",
            displayName: "Grace Hopper",
            excluded: true,
            excludedReason: "On leave until Monday.",
            teams: []
        });

        expect(candidate.excluded).toBe(true);
        expect(candidate.excludedReason).toBe("On leave until Monday.");
    });

    it("maps an excluded candidate without a reason (the viewer may not see reasons, D97)", () => {
        const candidate = ReviewDtoMapper.stepCandidate({
            id: "user-3",
            displayName: "Edsger Dijkstra",
            excluded: true,
            excludedReason: null,
            teams: ["Legal"]
        });

        expect(candidate.excluded).toBe(true);
        expect(candidate.excludedReason).toBeNull();
        expect(candidate.teamNames).toEqual(["Legal"]);
    });
});

describe("ReviewDtoMapper.stepRunInfo", () => {
    it("maps every field", () => {
        const info = ReviewDtoMapper.stepRunInfo(
            createStepRunInfoDto({
                taskId: "task-7",
                status: "failed",
                startedOn: T1,
                finishedOn: T2,
                iterations: 3,
                outcome: "failed",
                reason: "The step could not run."
            })
        );

        expect(info).toEqual({
            taskId: "task-7",
            status: "failed",
            startedOn: T1,
            finishedOn: T2,
            iterations: 3,
            outcome: "failed",
            reason: "The step could not run."
        });
    });

    it("keeps null times, outcome and reason (a task that has not finished)", () => {
        const info = ReviewDtoMapper.stepRunInfo(
            createStepRunInfoDto({
                status: "running",
                startedOn: null,
                finishedOn: null,
                outcome: null,
                reason: null
            })
        );

        expect(info.startedOn).toBeNull();
        expect(info.finishedOn).toBeNull();
        expect(info.outcome).toBeNull();
        expect(info.reason).toBeNull();
    });

    it.each(Object.values(StepRunTaskStatus))("accepts the status %s", status => {
        const info = ReviewDtoMapper.stepRunInfo(createStepRunInfoDto({ status }));

        expect(info.status).toBe(status);
    });

    it("throws for a status outside the union instead of showing a wrong one", () => {
        expect(() =>
            ReviewDtoMapper.stepRunInfo(createStepRunInfoDto({ status: "success" }))
        ).toThrow("Unknown step run status: success.");
    });
});

const createStep = (overrides: Partial<WorkflowStepDto> = {}): WorkflowStepDto => {
    return {
        id: "step-1",
        title: "Editorial check",
        color: "#2f80ed",
        description: "Check the copy.",
        type: "review",
        typeTitle: "Reviewing",
        config: {
            teams: ["team-1"],
            assignment: { strategy: "none", allowManualPick: false, rules: [] }
        },
        ...overrides
    };
};

const createWorkflow = (steps: WorkflowStepDto[]): WorkflowDto => {
    return {
        id: "workflow-1",
        name: "Editorial",
        models: ["cms.article", "cms.page"],
        steps
    };
};

describe("ReviewDtoMapper.workflow", () => {
    it("maps models to namespaces and every step field", () => {
        const workflow = ReviewDtoMapper.workflow(createWorkflow([createStep()]));

        expect(workflow).toEqual({
            id: "workflow-1",
            name: "Editorial",
            namespaces: ["cms.article", "cms.page"],
            steps: [
                {
                    id: "step-1",
                    title: "Editorial check",
                    color: "#2f80ed",
                    description: "Check the copy.",
                    type: "review",
                    typeTitle: "Reviewing",
                    allowManualPick: false,
                    assignedAutomatically: false,
                    candidateTeamNames: []
                }
            ]
        });
    });

    it("maps the candidate teams to their names, in the step's order", () => {
        const workflow = ReviewDtoMapper.workflow(
            createWorkflow([
                createStep({
                    candidateTeams: [
                        { id: "team-2", name: "Legal" },
                        { id: "team-1", name: "Editors" }
                    ]
                }),
                createStep({ id: "step-2", candidateTeams: null }),
                createStep({ id: "step-3" })
            ])
        );

        expect(workflow.steps.map(step => step.candidateTeamNames)).toEqual([
            ["Legal", "Editors"],
            [],
            []
        ]);
    });

    it("sets assignedAutomatically for a review step whose strategy is not none (R246)", () => {
        const workflow = ReviewDtoMapper.workflow(
            createWorkflow([
                createStep({ id: "a", config: { assignment: { strategy: "none" } } }),
                createStep({ id: "b", config: { assignment: { strategy: "roundRobin" } } }),
                createStep({ id: "c", config: { assignment: { strategy: "leastLoaded" } } })
            ])
        );

        expect(workflow.steps.map(step => step.assignedAutomatically)).toEqual([false, true, true]);
    });

    it("leaves assignedAutomatically false when the config or the strategy is absent or unreadable", () => {
        const workflow = ReviewDtoMapper.workflow(
            createWorkflow([
                createStep({ id: "a", config: null }),
                createStep({ id: "b", config: {} }),
                createStep({ id: "c", config: { assignment: null } }),
                createStep({ id: "d", config: { assignment: {} } }),
                createStep({ id: "e", config: { assignment: { strategy: 1 } } })
            ])
        );

        expect(workflow.steps.map(step => step.assignedAutomatically)).toEqual([
            false,
            false,
            false,
            false,
            false
        ]);
    });

    it("sets allowManualPick for a review step that allows it", () => {
        const workflow = ReviewDtoMapper.workflow(
            createWorkflow([
                createStep({
                    config: {
                        teams: ["team-1"],
                        assignment: { strategy: "none", allowManualPick: true, rules: [] }
                    }
                })
            ])
        );

        expect(workflow.steps[0].allowManualPick).toBe(true);
    });

    it("leaves allowManualPick false when the config or the flag is absent or not true", () => {
        const workflow = ReviewDtoMapper.workflow(
            createWorkflow([
                createStep({ id: "a", config: null }),
                createStep({ id: "b", config: {} }),
                createStep({ id: "c", config: { assignment: null } }),
                createStep({ id: "d", config: { assignment: {} } }),
                createStep({ id: "e", config: { assignment: { allowManualPick: "true" } } })
            ])
        );

        expect(workflow.steps.map(step => step.allowManualPick)).toEqual([
            false,
            false,
            false,
            false,
            false
        ]);
    });

    it("never allows a manual pick on a step that is not a review step", () => {
        const workflow = ReviewDtoMapper.workflow(
            createWorkflow([
                createStep({
                    type: "ai",
                    config: { assignment: { allowManualPick: true, strategy: "roundRobin" } }
                })
            ])
        );

        expect(workflow.steps[0].allowManualPick).toBe(false);
        expect(workflow.steps[0].assignedAutomatically).toBe(false);
    });

    it("maps an absent description to null", () => {
        const step = createStep({
            description: undefined as unknown as WorkflowStepDto["description"]
        });
        const workflow = ReviewDtoMapper.workflow(createWorkflow([step]));

        expect(workflow.steps[0].description).toBeNull();
    });
});
