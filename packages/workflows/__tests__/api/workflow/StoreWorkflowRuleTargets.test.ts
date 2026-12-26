import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PersistenceError } from "~/api/domain/PersistenceError.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import { ListTeamsUseCase } from "@webiny/api-core/features/security/teams/ListTeams/index.js";
import { FakeListTeams } from "~tests/api/__helpers/FakeListTeams.js";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { createReviewStep } from "~tests/api/__helpers/fixtures.js";
import { createWorkflowValues } from "~tests/api/__helpers/fixtures.js";
import { editor } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { OTHER_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { FakeListUsers } from "~tests/api/__helpers/FakeListUsers.js";
import { type FakeUser } from "~tests/api/__helpers/FakeListUsers.js";
import { RecordingEventPublisher } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { recordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { workflowEventTypes } from "~tests/api/__helpers/RecordingEventPublisher.js";
import type { WorkflowValues } from "~/api/domain/workflow/types.js";
import { StoreWorkflowUseCase } from "~/api/features/workflow/StoreWorkflow/index.js";
import { GetWorkflowUseCase } from "~/api/features/workflow/GetWorkflow/index.js";

const MEMBER_ID = "user-member";
const SECOND_MEMBER_ID = "user-second-member";
const OUTSIDER_ID = "user-outsider";
const DELETED_ID = "user-deleted";

const USERS: FakeUser[] = [
    { id: MEMBER_ID, displayName: "Mia Member", teams: [REVIEW_TEAM_ID] },
    { id: SECOND_MEMBER_ID, displayName: "Sam Second", teams: [OTHER_TEAM_ID] },
    { id: OUTSIDER_ID, displayName: "Otto Outsider", teams: ["team-x"] }
];

class ThrowingListUsers implements ListUsersUseCase.Interface {
    public async execute(): ReturnType<ListUsersUseCase.Interface["execute"]> {
        throw new Error("Users are down.");
    }
}

const userRule = (id: string, userId: string) => {
    return { id, conditions: {}, target: { type: "user", id: userId } };
};

const teamRule = (id: string, teamId: string) => {
    return { id, conditions: {}, target: { type: "team", id: teamId } };
};

const createValues = (rules: unknown[], editorialRules: unknown[] = []): WorkflowValues => {
    return createWorkflowValues({
        steps: [
            createReviewStep({ id: "legal", title: "Legal review", rules }),
            createReviewStep({
                id: "editorial",
                title: "Editorial review",
                teams: [OTHER_TEAM_ID],
                rules: editorialRules
            })
        ]
    });
};

const setup = async (listUsers: ListUsersUseCase.Interface | null = null) => {
    const users = new FakeListUsers(USERS);
    const { context } = await createContextHandler({
        setup: container => {
            container.registerInstance(ListUsersUseCase, listUsers ?? users);
            container.registerInstance(
                ListTeamsUseCase,
                new FakeListTeams([
                    { id: REVIEW_TEAM_ID, name: "Reviewers" },
                    { id: OTHER_TEAM_ID, name: "Other" }
                ])
            );
            container.registerDecorator(RecordingEventPublisher);
        }
    });
    users.watch(context.container.resolve(IdentityContext));
    const store = context.container.resolve(StoreWorkflowUseCase);
    recordedEvents.length = 0;
    return {
        users,
        storeWorkflow: {
            execute: (workflow: WorkflowValues, savedOn?: string) => {
                return store.execute({ workflow, savedOn, actor: editor });
            }
        },
        getWorkflow: context.container.resolve(GetWorkflowUseCase)
    };
};

describe("StoreWorkflowUseCase: rule user targets", () => {
    it("stores user targets that are members of the step's teams, one lookup for every step, without authorization", async () => {
        const { storeWorkflow, users } = await setup();

        const stored = await storeWorkflow.execute(
            createValues(
                [
                    userRule("rule-1", MEMBER_ID),
                    teamRule("rule-2", REVIEW_TEAM_ID),
                    userRule("rule-3", MEMBER_ID)
                ],
                [userRule("rule-4", SECOND_MEMBER_ID)]
            )
        );

        expect(stored.isOk()).toBe(true);
        expect(users.calls).toEqual([
            {
                input: { where: { id_in: [MEMBER_ID, SECOND_MEMBER_ID] } },
                authorizationEnabled: false
            }
        ]);
    });

    it("does not look users up when no rule targets a user", async () => {
        const { storeWorkflow, users } = await setup();

        const stored = await storeWorkflow.execute(
            createValues([teamRule("rule-1", REVIEW_TEAM_ID)])
        );

        expect(stored.isOk()).toBe(true);
        expect(users.calls).toEqual([]);
    });

    it("refuses a user target outside the step's teams and stores nothing", async () => {
        const { storeWorkflow, getWorkflow } = await setup();

        const result = await storeWorkflow.execute(
            createValues([userRule("rule-1", MEMBER_ID), userRule("rule-2", OUTSIDER_ID)])
        );

        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.message).toBe("The target user is not a member of the step's teams.");
        expect(result.error.data).toEqual({
            stepId: "legal",
            field: "config.assignment.rules.target",
            workflowId: null,
            ruleId: "rule-2"
        });
        const read = await getWorkflow.execute({ id: "workflow-1" });
        expect(read.error.code).toBe("Workflows/Workflow/NotFound");
        expect(workflowEventTypes()).toEqual([]);
    });

    it("refuses a user target that does not exist (deleted user)", async () => {
        const { storeWorkflow } = await setup();

        const result = await storeWorkflow.execute(
            createValues([], [userRule("rule-9", DELETED_ID)])
        );

        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.message).toBe("The target user is not a member of the step's teams.");
        expect(result.error.data).toEqual({
            stepId: "editorial",
            field: "config.assignment.rules.target",
            workflowId: null,
            ruleId: "rule-9"
        });
    });

    it("refuses a team target outside the step's teams on the same save path, naming the rule, and stores nothing", async () => {
        const { storeWorkflow, getWorkflow, users } = await setup();

        const result = await storeWorkflow.execute(
            createValues([userRule("rule-1", MEMBER_ID), teamRule("rule-2", OTHER_TEAM_ID)])
        );

        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.message).toBe(
            "The target team is not one of the step's reviewing teams."
        );
        expect(result.error.data).toEqual({
            stepId: "legal",
            field: "config.assignment.rules.target",
            workflowId: null,
            ruleId: "rule-2"
        });
        expect(users.calls).toEqual([]);
        const read = await getWorkflow.execute({ id: "workflow-1" });
        expect(read.error.code).toBe("Workflows/Workflow/NotFound");
        expect(workflowEventTypes()).toEqual([]);
    });

    it("accepts a team target that is one of the step's teams", async () => {
        const { storeWorkflow } = await setup();

        const stored = await storeWorkflow.execute(
            createValues([teamRule("rule-1", REVIEW_TEAM_ID)], [teamRule("rule-2", OTHER_TEAM_ID)])
        );

        expect(stored.isOk()).toBe(true);
    });

    it("refuses a team target whose team was deleted, naming the rule", async () => {
        const { storeWorkflow } = await setup();
        const values = createWorkflowValues({
            steps: [
                createReviewStep({
                    id: "legal",
                    title: "Legal review",
                    teams: [REVIEW_TEAM_ID, "team-deleted"],
                    rules: [teamRule("rule-1", REVIEW_TEAM_ID), teamRule("rule-2", "team-deleted")]
                })
            ]
        });

        const result = await storeWorkflow.execute(values);

        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.message).toBe("The team was deleted.");
        expect(result.error.data).toEqual({
            stepId: "legal",
            field: "config.assignment.rules.target",
            workflowId: null,
            ruleId: "rule-2"
        });
        expect(workflowEventTypes()).toEqual([]);
    });

    it("checks user targets on update too and keeps the stored workflow", async () => {
        const { storeWorkflow, getWorkflow } = await setup();
        const created = expectOk(await storeWorkflow.execute(createValues([])));

        const result = await storeWorkflow.execute(
            createValues([userRule("rule-1", OUTSIDER_ID)]),
            created.savedOn
        );

        expect(result.error.code).toBe("Workflows/Workflow/ValidationError");
        expect(result.error.message).toBe("The target user is not a member of the step's teams.");
        expect(result.error.data).toEqual({
            stepId: "legal",
            field: "config.assignment.rules.target",
            workflowId: null,
            ruleId: "rule-1"
        });
        const read = expectOk(await getWorkflow.execute({ id: "workflow-1" }));
        expect(read.savedOn).toBe(created.savedOn);
    });

    it("returns the persistence error when the lookup fails", async () => {
        const { storeWorkflow, getWorkflow, users } = await setup();
        users.failuresLeft = 1;

        const failed = await storeWorkflow.execute(createValues([userRule("rule-1", MEMBER_ID)]));

        expect(failed.error.code).toBe("Workflows/Workflow/PersistenceError");
        expect(PersistenceError.hasSource(failed.error) && failed.error.source.message).toBe(
            "Storage is not available."
        );
        const read = await getWorkflow.execute({ id: "workflow-1" });
        expect(read.error.code).toBe("Workflows/Workflow/NotFound");
    });

    it("returns the persistence error when the lookup throws", async () => {
        const { storeWorkflow } = await setup(new ThrowingListUsers());

        const thrown = await storeWorkflow.execute(createValues([userRule("rule-1", MEMBER_ID)]));

        expect(thrown.error.code).toBe("Workflows/Workflow/PersistenceError");
        expect(PersistenceError.hasSource(thrown.error) && thrown.error.source.message).toBe(
            "Users are down."
        );
    });
});
