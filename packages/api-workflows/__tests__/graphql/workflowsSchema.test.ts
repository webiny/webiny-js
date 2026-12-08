import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import zod from "zod";
import { automationStepConfigSchema } from "~/domain/automation/automationStepConfigSchema.js";
import { registerTestAutomation } from "~tests/__helpers/TestAutomationDefinition.js";
import { TEST_AUTOMATION_ID } from "~tests/__helpers/TestAutomationDefinition.js";
import { registerTestAiTool } from "~tests/__helpers/TestWorkflowAiTool.js";
import { TEST_AI_TOOL_NAME } from "~tests/__helpers/TestWorkflowAiTool.js";
import { BUILT_IN_AI_TOOL_NAMES } from "~tests/__helpers/withoutBuiltInAiTools.js";
import { withoutBuiltInAiTools } from "~tests/__helpers/withoutBuiltInAiTools.js";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { PROJECT_PACKAGE_FEATURE_NAME } from "@webiny/wcp/types.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { CmsTestHandlerParams } from "@webiny/api-headless-cms-testing";
import { MailerService } from "@webiny/api-mailer";
import { NotificationTransport } from "~/features/notifications/NotificationTransport/index.js";
import { createContextHandler } from "~tests/__helpers/handler.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import { ListTeamsUseCase } from "@webiny/api-core/features/security/teams/ListTeams/index.js";
import { FakeListUsers } from "~tests/__helpers/FakeListUsers.js";
import { type FakeUser } from "~tests/__helpers/FakeListUsers.js";
import { FakeListTeams } from "~tests/__helpers/FakeListTeams.js";
import { type FakeTeam } from "~tests/__helpers/FakeListTeams.js";
import { setTeamsFlag } from "~tests/__helpers/teamsFlag.js";

const EDITOR: SecurityPermission[] = [{ name: "workflows", editor: true }];
/** Has a workflows permission, but not `editor`. */
const REASSIGNER: SecurityPermission[] = [{ name: "workflows", reassign: true }];

const FUTURE = "2999-01-01T00:00:00.000Z";
const PAST = "2000-01-01T00:00:00.000Z";

/** The fake gives every user the email `<id>@webiny.test`. */
const API_USERS: FakeUser[] = [
    { id: "user-cara", displayName: "Cara Clark", teams: [] },
    { id: "user-anna", displayName: "Anna Adams", teams: ["team-editorial"] }
];

const API_TEAMS: FakeTeam[] = [
    { id: "team-editorial", name: "Editorial" },
    { id: "team-design", name: "design" }
];

const ERROR_FIELDS = /* GraphQL */ `
    error {
        code
        message
        data
    }
`;

const SETTINGS_FIELDS = /* GraphQL */ `
    data {
        exclusions {
            userId
            reason
            endsOn
        }
        publishingOverrides {
            userId
            app
            targets
        }
    }
    ${ERROR_FIELDS}
`;

const GET_SETTINGS = /* GraphQL */ `
    query GetSettings($includeExpired: Boolean) {
        workflows {
            getSettings(includeExpired: $includeExpired) {
                ${SETTINGS_FIELDS}
            }
        }
    }
`;

const UPDATE_SETTINGS = /* GraphQL */ `
    mutation UpdateSettings($data: WorkflowsSettingsInput!) {
        workflows {
            updateSettings(data: $data) {
                ${SETTINGS_FIELDS}
            }
        }
    }
`;

const LIST_STEP_TYPES = /* GraphQL */ `
    query ListStepTypes {
        workflows {
            listStepTypes {
                data {
                    type
                    title
                    available
                    unavailableReason
                    configSchema
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_AI_TOOLS = /* GraphQL */ `
    query ListAiTools {
        workflows {
            listAiTools {
                data {
                    name
                    title
                    description
                    label
                    summary
                    changesContent
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_NOTIFICATION_TRANSPORTS = /* GraphQL */ `
    query ListNotificationTransports {
        workflows {
            listNotificationTransports {
                data {
                    id
                    title
                    description
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_AUTOMATION_DEFINITIONS = /* GraphQL */ `
    query ListAutomationDefinitions {
        workflows {
            listAutomationDefinitions {
                data {
                    id
                    name
                    models
                    settingsSchema
                    keySetting
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_TEAMS = /* GraphQL */ `
    query ListTeams($search: String, $ids: [String!], $limit: Int) {
        workflows {
            listTeams(search: $search, ids: $ids, limit: $limit) {
                data {
                    teams {
                        id
                        name
                        memberCount
                    }
                    missingIds
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_USERS = /* GraphQL */ `
    query ListUsers($search: String, $ids: [String!], $limit: Int, $teamIds: [String!]) {
        workflows {
            listUsers(search: $search, ids: $ids, limit: $limit, teamIds: $teamIds) {
                data {
                    users {
                        id
                        displayName
                        teamIds
                    }
                    missingIds
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

interface ErrorRow {
    code: string;
    message: string;
    data: unknown;
}

interface ExclusionRow {
    userId: string;
    reason: string | null;
    endsOn: string | null;
}

interface PublishingOverrideRow {
    userId: string;
    app: string;
    targets: string[];
}

interface SettingsRow {
    exclusions: ExclusionRow[];
    publishingOverrides: PublishingOverrideRow[];
}

interface SettingsEnvelope {
    data: SettingsRow | null;
    error: ErrorRow | null;
}

interface JsonSchemaRow {
    type?: string;
    properties?: Record<string, unknown>;
}

interface StepTypeRow {
    type: string;
    title: string;
    available: boolean;
    unavailableReason: string | null;
    configSchema: JsonSchemaRow | null;
}

interface StepTypesEnvelope {
    data: StepTypeRow[] | null;
    error: ErrorRow | null;
}

interface AutomationDefinitionRow {
    id: string;
    name: string;
    models: string[];
    settingsSchema: JsonSchemaRow | null;
    keySetting: string | null;
}

interface AutomationDefinitionsEnvelope {
    data: AutomationDefinitionRow[] | null;
    error: ErrorRow | null;
}

interface ListAutomationDefinitionsResult {
    listAutomationDefinitions: AutomationDefinitionsEnvelope;
}

interface AiToolRow {
    name: string;
    title: string;
    description: string;
    label: string;
    summary: string;
    changesContent: boolean;
}

interface AiToolsEnvelope {
    data: AiToolRow[] | null;
    error: ErrorRow | null;
}

interface ListAiToolsResult {
    listAiTools: AiToolsEnvelope;
}

interface NotificationTransportRow {
    id: string;
    title: string;
    description: string | null;
}

interface NotificationTransportsEnvelope {
    data: NotificationTransportRow[] | null;
    error: ErrorRow | null;
}

interface ListNotificationTransportsResult {
    listNotificationTransports: NotificationTransportsEnvelope;
}

interface UserRow {
    id: string;
    displayName: string;
    teamIds: string[];
}

interface UserListRow {
    users: UserRow[];
    missingIds: string[];
}

interface UserListEnvelope {
    data: UserListRow | null;
    error: ErrorRow | null;
}

interface TeamRow {
    id: string;
    name: string;
    memberCount: number;
}

interface TeamListRow {
    teams: TeamRow[];
    missingIds: string[];
}

interface TeamListEnvelope {
    data: TeamListRow | null;
    error: ErrorRow | null;
}

interface ListTeamsResult {
    listTeams: TeamListEnvelope;
}

interface GetSettingsResult {
    getSettings: SettingsEnvelope;
}

interface UpdateSettingsResult {
    updateSettings: SettingsEnvelope;
}

interface ListStepTypesResult {
    listStepTypes: StepTypesEnvelope;
}

interface ListUsersResult {
    listUsers: UserListEnvelope;
}

interface WorkflowsRoot<TResult> {
    workflows: TResult;
}

interface GraphQLBody<TData> {
    data: TData;
}

interface IntrospectionNamedRow {
    name: string;
}

interface IntrospectionTypeRow {
    name: string;
    fields: IntrospectionNamedRow[] | null;
    inputFields: IntrospectionNamedRow[] | null;
    enumValues: IntrospectionNamedRow[] | null;
}

interface IntrospectionSchemaRow {
    types: IntrospectionTypeRow[];
}

interface IntrospectionData {
    __schema: IntrospectionSchemaRow;
}

interface ApiParams extends CmsTestHandlerParams {
    /** The teams switch; absent keeps the default, on under the test license. `false` forces it off. */
    teams?: boolean;
}

const createApi = async (params: ApiParams) => {
    const users = new FakeListUsers(API_USERS);
    const teams = new FakeListTeams(API_TEAMS);
    // The use case tests pin the `withoutAuthorization` wrap; here only the calls are counted.
    const { createQuery, createMutation } = await createContextHandler({
        ...params,
        setup: async container => {
            container.registerInstance(ListUsersUseCase, users);
            container.registerInstance(ListTeamsUseCase, teams);
            if (params.teams !== undefined) {
                setTeamsFlag(container, params.teams);
            }
            await params.setup?.(container);
        }
    });
    return {
        users,
        teams,
        getSettings: createQuery<GraphQLBody<WorkflowsRoot<GetSettingsResult>>>(GET_SETTINGS),
        updateSettings:
            createMutation<GraphQLBody<WorkflowsRoot<UpdateSettingsResult>>>(UPDATE_SETTINGS),
        listStepTypes:
            createQuery<GraphQLBody<WorkflowsRoot<ListStepTypesResult>>>(LIST_STEP_TYPES),
        listAutomationDefinitions: createQuery<
            GraphQLBody<WorkflowsRoot<ListAutomationDefinitionsResult>>
        >(LIST_AUTOMATION_DEFINITIONS),
        listAiTools: createQuery<GraphQLBody<WorkflowsRoot<ListAiToolsResult>>>(LIST_AI_TOOLS),
        listNotificationTransports: createQuery<
            GraphQLBody<WorkflowsRoot<ListNotificationTransportsResult>>
        >(LIST_NOTIFICATION_TRANSPORTS),
        listUsers: createQuery<GraphQLBody<WorkflowsRoot<ListUsersResult>>>(LIST_USERS),
        listTeams: createQuery<GraphQLBody<WorkflowsRoot<ListTeamsResult>>>(LIST_TEAMS)
    };
};

const notAuthorized = (action: string): SettingsEnvelope => {
    return {
        data: null,
        error: {
            code: "Workflows/Workflow/NotAuthorized",
            message: `You are not allowed to ${action}.`,
            data: { action }
        }
    };
};

/** Field, input field or enum value names of one type, in SDL order. */
const memberNames = (types: IntrospectionTypeRow[], name: string): string[] => {
    const type = types.find(item => item.name === name);
    const members = type?.fields ?? type?.inputFields ?? type?.enumValues ?? [];
    return members.map(member => member.name);
};

describe("workflows GraphQL root", () => {
    it("returns and updates the settings for an editor (D133)", async () => {
        const api = await createApi({ permissions: EDITOR });

        const [initial] = await api.getSettings();
        expect(initial.data.workflows.getSettings).toEqual({
            data: { exclusions: [], publishingOverrides: [] },
            error: null
        });

        const [updated] = await api.updateSettings({
            data: {
                exclusions: [
                    { userId: "user-a", reason: "On leave", endsOn: FUTURE },
                    { userId: "user-b", endsOn: PAST }
                ]
            }
        });
        expect(updated.data.workflows.updateSettings).toEqual({
            data: {
                exclusions: [
                    { userId: "user-a", reason: "On leave", endsOn: FUTURE },
                    { userId: "user-b", reason: null, endsOn: PAST }
                ],
                publishingOverrides: []
            },
            error: null
        });

        const [active] = await api.getSettings();
        expect(active.data.workflows.getSettings.data).toEqual({
            exclusions: [{ userId: "user-a", reason: "On leave", endsOn: FUTURE }],
            publishingOverrides: []
        });

        const [all] = await api.getSettings({ includeExpired: true });
        expect(all.data.workflows.getSettings.data?.exclusions.map(row => row.userId)).toEqual([
            "user-a",
            "user-b"
        ]);
    });

    it("saves one list and keeps the other, expired exclusions included", async () => {
        const api = await createApi({ permissions: EDITOR });
        const publishingOverrides = [{ userId: "user-a", app: "cms", targets: ["article"] }];
        await api.updateSettings({
            data: {
                exclusions: [
                    { userId: "user-a", endsOn: FUTURE },
                    { userId: "user-b", endsOn: PAST }
                ]
            }
        });

        const [afterOverrides] = await api.updateSettings({ data: { publishingOverrides } });
        expect(afterOverrides.data.workflows.updateSettings.error).toBeNull();
        const [all] = await api.getSettings({ includeExpired: true });
        expect(all.data.workflows.getSettings.data?.exclusions.map(row => row.userId)).toEqual([
            "user-a",
            "user-b"
        ]);
        expect(all.data.workflows.getSettings.data?.publishingOverrides).toEqual(
            publishingOverrides
        );

        await api.updateSettings({ data: { exclusions: [] } });
        const [rest] = await api.getSettings({ includeExpired: true });
        expect(rest.data.workflows.getSettings.data).toEqual({
            exclusions: [],
            publishingOverrides
        });
    });

    it("refuses the settings to a user without editor, with code and data", async () => {
        const reassigner = await createApi({ permissions: REASSIGNER });

        const [read] = await reassigner.getSettings();
        expect(read.data.workflows.getSettings).toEqual(
            notAuthorized("view the workflow settings")
        );

        const [write] = await reassigner.updateSettings({
            data: { exclusions: [{ userId: "user-a" }] }
        });
        expect(write.data.workflows.updateSettings).toEqual(
            notAuthorized("change the workflow settings")
        );

        const editor = await createApi({ permissions: EDITOR });
        const [stored] = await editor.getSettings({ includeExpired: true });
        expect(stored.data.workflows.getSettings.data).toEqual({
            exclusions: [],
            publishingOverrides: []
        });
    });

    it("returns the settings validation error with code and data", async () => {
        const api = await createApi({ permissions: EDITOR });

        const [response] = await api.updateSettings({
            data: {
                exclusions: [{ userId: "user-a" }, { userId: "user-a", endsOn: FUTURE }]
            }
        });

        expect(response.data.workflows.updateSettings).toEqual({
            data: null,
            error: {
                code: "Workflows/Settings/Validation",
                message: "This user is already in the list. Edit it instead.",
                data: { userId: "user-a" }
            }
        });
    });

    it("lists the step types with AI unavailable without AI powerups (D130)", async () => {
        const api = await createApi({ permissions: EDITOR, teams: true });

        const [response] = await api.listStepTypes();
        const { data, error } = response.data.workflows.listStepTypes;

        expect(error).toBeNull();
        expect(data?.map(row => row.type)).toEqual(["review", "ai", "automation"]);
        const [review, ai, automation] = data ?? [];
        expect(review).toMatchObject({
            title: "Review",
            available: true,
            unavailableReason: null
        });
        expect(review.configSchema).toMatchObject({ type: "object" });
        expect(Object.keys(review.configSchema?.properties ?? {})).toEqual(["teams", "assignment"]);
        expect(ai).toEqual({
            type: "ai",
            title: "AI",
            available: false,
            unavailableReason: "AI powerups are not enabled.",
            configSchema: null
        });
        expect(automation).toEqual({
            type: "automation",
            title: "Automation",
            available: false,
            unavailableReason: "No automation is defined.",
            configSchema: zod.toJSONSchema(automationStepConfigSchema, {
                io: "input",
                unrepresentable: "any"
            })
        });
    });

    it("lists the review step type unavailable when teams are off (Q58, R290)", async () => {
        const api = await createApi({ permissions: EDITOR, teams: false });

        const [response] = await api.listStepTypes();
        const { data, error } = response.data.workflows.listStepTypes;

        expect(error).toBeNull();
        expect(data?.[0]).toMatchObject({
            type: "review",
            available: false,
            unavailableReason: "Teams are not enabled."
        });
        expect(data?.[0].configSchema).toMatchObject({ type: "object" });
    });

    it("lists AI as available with AI powerups (D130)", async () => {
        const license = createTestWcpLicense();
        license.package.features[PROJECT_PACKAGE_FEATURE_NAME.AI_POWERUPS] = {
            enabled: true,
            options: { cms: { entryGeneration: true } }
        };
        const api = await createApi({ permissions: EDITOR, testProjectLicense: license });

        const [response] = await api.listStepTypes();
        const ai = response.data.workflows.listStepTypes.data?.find(row => row.type === "ai");

        expect(ai).toEqual({
            type: "ai",
            title: "AI",
            available: true,
            unavailableReason: null,
            configSchema: null
        });
    });

    it("refuses the step types to a user without editor", async () => {
        const api = await createApi({ permissions: REASSIGNER });

        const [response] = await api.listStepTypes();

        expect(response.data.workflows.listStepTypes).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to list the step types.",
                data: { action: "list the step types" }
            }
        });
    });

    it("lists the step types with automation available once a definition is registered", async () => {
        const api = await createApi({
            permissions: EDITOR,
            setup: container => {
                registerTestAutomation(container);
            }
        });

        const [response] = await api.listStepTypes();
        const automation = response.data.workflows.listStepTypes.data?.find(
            row => row.type === "automation"
        );

        expect(automation).toMatchObject({ available: true, unavailableReason: null });
    });

    it("lists the automation definitions with their settings schema (R138)", async () => {
        const api = await createApi({
            permissions: EDITOR,
            setup: container => {
                registerTestAutomation(container, { models: ["cms.*"] });
            }
        });

        const [response] = await api.listAutomationDefinitions();
        const { data, error } = response.data.workflows.listAutomationDefinitions;

        expect(error).toBeNull();
        expect(data).toHaveLength(1);
        expect(data?.[0]).toMatchObject({
            id: TEST_AUTOMATION_ID,
            name: "Test automation",
            models: ["cms.*"],
            keySetting: null
        });
        expect(data?.[0].settingsSchema).toMatchObject({ type: "object" });
        expect(Object.keys(data?.[0].settingsSchema?.properties ?? {})).toEqual([
            "mode",
            "comment"
        ]);
    });

    it("lists no automation definitions when none is registered", async () => {
        const api = await createApi({ permissions: EDITOR });

        const [response] = await api.listAutomationDefinitions();

        expect(response.data.workflows.listAutomationDefinitions).toEqual({
            data: [],
            error: null
        });
    });

    it("refuses the automation definitions to a user without editor", async () => {
        const api = await createApi({ permissions: REASSIGNER });

        const [response] = await api.listAutomationDefinitions();

        expect(response.data.workflows.listAutomationDefinitions).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to list automations.",
                data: { action: "list automations" }
            }
        });
    });

    it("lists the AI tools by title, with no schema (R167, R176)", async () => {
        const api = await createApi({
            permissions: EDITOR,
            setup: container => {
                registerTestAiTool(container, {
                    name: "zuluTool",
                    title: "Zulu",
                    changesContent: true
                });
                registerTestAiTool(container, {
                    title: "Alpha",
                    description: "A tool for tests."
                });
            }
        });

        const [response] = await api.listAiTools();

        const envelope = response.data.workflows.listAiTools;

        expect(envelope.error).toBeNull();
        expect(withoutBuiltInAiTools(envelope.data ?? [])).toEqual([
            {
                name: TEST_AI_TOOL_NAME,
                title: "Alpha",
                description: "A tool for tests.",
                label: "Test tool label",
                summary: "A summary for tests.",
                changesContent: false
            },
            {
                name: "zuluTool",
                title: "Zulu",
                description: "A tool for tests.",
                label: "Test tool label",
                summary: "A summary for tests.",
                changesContent: true
            }
        ]);
    });

    it("lists only the built-in AI tools when no other is registered", async () => {
        const api = await createApi({ permissions: EDITOR });

        const [response] = await api.listAiTools();

        const envelope = response.data.workflows.listAiTools;
        expect(envelope.error).toBeNull();
        expect((envelope.data ?? []).map(row => row.name)).toEqual(BUILT_IN_AI_TOOL_NAMES);
        expect((envelope.data ?? []).map(row => row.changesContent)).toEqual([false, true]);
    });

    it("refuses the AI tools to a user without editor", async () => {
        const api = await createApi({ permissions: REASSIGNER });

        const [response] = await api.listAiTools();

        expect(response.data.workflows.listAiTools).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to list AI tools.",
                data: { action: "list AI tools" }
            }
        });
    });

    it("lists the notification transports for an editor with an optional description", async () => {
        const api = await createApi({
            permissions: EDITOR,
            setup: container => {
                container.registerInstance(MailerService, {} as MailerService.Interface);
                container.registerInstance(NotificationTransport, {
                    id: "plain",
                    title: "Plain",
                    send: async () => {}
                });
            }
        });

        const [response] = await api.listNotificationTransports();

        expect(response.data.workflows.listNotificationTransports).toEqual({
            data: [
                {
                    id: "e-mail",
                    title: "E-mail",
                    description: "Sends an e-mail to the people who need to act."
                },
                { id: "plain", title: "Plain", description: null }
            ],
            error: null
        });
    });

    it("refuses the notification transports to a user without editor", async () => {
        const api = await createApi({
            permissions: REASSIGNER,
            setup: container => {
                container.registerInstance(MailerService, {} as MailerService.Interface);
            }
        });

        const [response] = await api.listNotificationTransports();

        expect(response.data.workflows.listNotificationTransports).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to list notification transports.",
                data: { action: "list notification transports" }
            }
        });
    });

    it("lists users with their team ids for an editor, by search and by ids (D48, D117, R286)", async () => {
        const api = await createApi({ permissions: EDITOR, teams: true });

        const [searched] = await api.listUsers({ search: "ANNA" });
        const [byIds] = await api.listUsers({ ids: ["user-cara", "user-gone"] });

        expect(searched.data.workflows.listUsers).toEqual({
            data: {
                users: [
                    { id: "user-anna", displayName: "Anna Adams", teamIds: ["team-editorial"] }
                ],
                missingIds: []
            },
            error: null
        });
        expect(byIds.data.workflows.listUsers).toEqual({
            data: {
                users: [{ id: "user-cara", displayName: "Cara Clark", teamIds: [] }],
                missingIds: ["user-gone"]
            },
            error: null
        });
        expect(api.users.calls).toHaveLength(2);
    });

    it("narrows the user list to the members of teams with teamIds (R286)", async () => {
        const api = await createApi({ permissions: EDITOR, teams: true });

        const [members] = await api.listUsers({ teamIds: ["team-editorial"] });
        const [nobody] = await api.listUsers({ teamIds: ["team-design"] });

        expect(members.data.workflows.listUsers).toEqual({
            data: {
                users: [
                    { id: "user-anna", displayName: "Anna Adams", teamIds: ["team-editorial"] }
                ],
                missingIds: []
            },
            error: null
        });
        expect(nobody.data.workflows.listUsers).toEqual({
            data: { users: [], missingIds: [] },
            error: null
        });
    });

    it("returns empty team ids and no users for a team filter when teams are off (Q58, R286)", async () => {
        const api = await createApi({ permissions: EDITOR, teams: false });

        const [everyone] = await api.listUsers({});
        const [scoped] = await api.listUsers({ teamIds: ["team-editorial"] });

        expect(everyone.data.workflows.listUsers).toEqual({
            data: {
                users: [
                    { id: "user-anna", displayName: "Anna Adams", teamIds: [] },
                    { id: "user-cara", displayName: "Cara Clark", teamIds: [] }
                ],
                missingIds: []
            },
            error: null
        });
        expect(scoped.data.workflows.listUsers).toEqual({
            data: { users: [], missingIds: [] },
            error: null
        });
        expect(api.users.calls).toHaveLength(1);
    });

    it("refuses the user list to a user without editor", async () => {
        const api = await createApi({ permissions: REASSIGNER });

        const [response] = await api.listUsers({ limit: 10 });

        expect(response.data.workflows.listUsers).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to list users.",
                data: { action: "list users" }
            }
        });
        expect(api.users.calls).toEqual([]);
    });

    it("lists teams with their member count for an editor, by search and by ids (Q42, R268)", async () => {
        const api = await createApi({ permissions: EDITOR, teams: true });

        const [searched] = await api.listTeams({ search: "EDIT" });
        const [byIds] = await api.listTeams({ ids: ["team-design", "team-gone"] });

        expect(searched.data.workflows.listTeams).toEqual({
            data: {
                teams: [{ id: "team-editorial", name: "Editorial", memberCount: 1 }],
                missingIds: []
            },
            error: null
        });
        expect(byIds.data.workflows.listTeams).toEqual({
            data: {
                teams: [{ id: "team-design", name: "design", memberCount: 0 }],
                missingIds: ["team-gone"]
            },
            error: null
        });
        expect(api.teams.calls).toHaveLength(2);
    });

    it("answers an empty team list without querying when teams are off (Q58, R290)", async () => {
        const api = await createApi({ permissions: EDITOR, teams: false });

        const [searched] = await api.listTeams({ search: "EDIT" });
        const [byIds] = await api.listTeams({ ids: ["team-design", "team-gone"] });

        expect(searched.data.workflows.listTeams).toEqual({
            data: { teams: [], missingIds: [] },
            error: null
        });
        expect(byIds.data.workflows.listTeams).toEqual({
            data: { teams: [], missingIds: [] },
            error: null
        });
        expect(api.teams.calls).toEqual([]);
        expect(api.users.calls).toEqual([]);
    });

    it("refuses the team list to a user without editor", async () => {
        const api = await createApi({ permissions: REASSIGNER });

        const [response] = await api.listTeams({ limit: 10 });

        expect(response.data.workflows.listTeams).toEqual({
            data: null,
            error: {
                code: "Workflows/Workflow/NotAuthorized",
                message: "You are not allowed to list teams.",
                data: { action: "list teams" }
            }
        });
        expect(api.teams.calls).toEqual([]);
        expect(api.users.calls).toEqual([]);
    });

    it("answers more than 200 team ids with the validation error", async () => {
        const api = await createApi({ permissions: EDITOR });
        const ids = Array.from({ length: 201 }, (_, index) => `team-${index}`);

        const [response] = await api.listTeams({ ids });

        const result = response.data.workflows.listTeams;
        expect(result.data).toBeNull();
        expect(result.error?.code).toBe("Workflows/Workflow/Validation");
        expect(result.error?.message).toBe("Too many team ids.");
        expect(api.teams.calls).toEqual([]);
    });

    it("exposes the shared types the app schemas reuse (R100)", async () => {
        const { introspect } = await createContextHandler({ permissions: EDITOR });

        const [body] = await introspect();
        const introspection: GraphQLBody<IntrospectionData> = body;
        const types = introspection.data.__schema.types;

        expect(memberNames(types, "Query")).toContain("workflows");
        expect(memberNames(types, "Mutation")).toContain("workflows");
        expect(memberNames(types, "WorkflowsQuery")).toEqual([
            "getSettings",
            "listMyPublishingOverrides",
            "listStepTypes",
            "listAutomationDefinitions",
            "listAiTools",
            "listNotificationTransports",
            "listUsers",
            "listTeams"
        ]);
        expect(memberNames(types, "WorkflowsAutomationDefinition")).toEqual([
            "id",
            "name",
            "models",
            "settingsSchema",
            "keySetting"
        ]);
        expect(memberNames(types, "WorkflowsAutomationDefinitionListResponse")).toEqual([
            "data",
            "error"
        ]);
        expect(memberNames(types, "WorkflowsAiTool")).toEqual([
            "name",
            "title",
            "description",
            "label",
            "summary",
            "changesContent"
        ]);
        expect(memberNames(types, "WorkflowsAiToolListResponse")).toEqual(["data", "error"]);
        expect(memberNames(types, "WorkflowsNotificationTransport")).toEqual([
            "id",
            "title",
            "description"
        ]);
        expect(memberNames(types, "WorkflowsNotificationTransportListResponse")).toEqual([
            "data",
            "error"
        ]);
        expect(memberNames(types, "WorkflowsUser")).toEqual(["id", "displayName"]);
        expect(memberNames(types, "WorkflowsListedUser")).toEqual([
            "id",
            "displayName",
            "teamIds",
            "teams"
        ]);
        expect(memberNames(types, "WorkflowsTeam")).toEqual(["id", "name"]);
        expect(memberNames(types, "WorkflowsUserListResult")).toEqual(["users", "missingIds"]);
        expect(memberNames(types, "WorkflowsUserListResponse")).toEqual(["data", "error"]);
        expect(memberNames(types, "WorkflowsTeamSummary")).toEqual(["id", "name", "memberCount"]);
        expect(memberNames(types, "WorkflowsTeamListResult")).toEqual(["teams", "missingIds"]);
        expect(memberNames(types, "WorkflowsTeamListResponse")).toEqual(["data", "error"]);
        expect(memberNames(types, "WorkflowsStepCandidate")).toEqual([
            "id",
            "displayName",
            "excluded",
            "excludedReason",
            "teams"
        ]);
        expect(memberNames(types, "WorkflowsRoutingTraceOutcome")).toEqual([
            "matched",
            "notMatched",
            "skipped",
            "notEvaluated"
        ]);
        expect(memberNames(types, "WorkflowsRoutingCondition")).toEqual([
            "requesterUser",
            "requesterTeam",
            "folder"
        ]);
        expect(memberNames(types, "WorkflowsRoutingTraceEntry")).toEqual([
            "ruleId",
            "outcome",
            "reason",
            "failedConditions"
        ]);
        expect(memberNames(types, "WorkflowsRoutingSkip")).toEqual([
            "userId",
            "displayName",
            "reason"
        ]);
        expect(memberNames(types, "WorkflowsRoutingInspection")).toEqual([
            "owner",
            "source",
            "ruleId",
            "strategy",
            "trace",
            "skipped",
            "narrowedTeamId",
            "candidateIds",
            "candidateCount"
        ]);
        expect(memberNames(types, "WorkflowsMutation")).toEqual(["updateSettings"]);
        expect(memberNames(types, "WorkflowsError")).toEqual(["code", "message", "data", "stack"]);
        expect(memberNames(types, "WorkflowsListMeta")).toEqual(["cursor", "hasMoreItems"]);
        expect(memberNames(types, "WorkflowsBooleanResponse")).toEqual(["data", "error"]);
        expect(memberNames(types, "WorkflowsActor")).toEqual([
            "type",
            "id",
            "displayName",
            "identityType"
        ]);
        expect(memberNames(types, "WorkflowsWorkflow")).toEqual([
            "id",
            "name",
            "models",
            "steps",
            "createdOn",
            "savedOn",
            "createdBy",
            "savedBy"
        ]);
        expect(memberNames(types, "WorkflowsWorkflowInput")).toEqual([
            "id",
            "name",
            "models",
            "steps"
        ]);
        const stepFields = [
            "id",
            "title",
            "color",
            "description",
            "type",
            "notifications",
            "config"
        ];
        expect(memberNames(types, "WorkflowsStep")).toEqual([...stepFields, "candidateTeams"]);
        expect(memberNames(types, "WorkflowsStepInput")).toEqual(stepFields);
        expect(memberNames(types, "WorkflowsReview")).toEqual([
            "id",
            "workflowId",
            "model",
            "targetId",
            "targetRevisionId",
            "title",
            "isActive",
            "state",
            "currentStepId",
            "currentStepState",
            "currentStepType",
            "currentOwnerId",
            "currentCandidateTeamIds",
            "targetContext",
            "workflow",
            "steps",
            "createdBy",
            "cancelledBy",
            "overriddenBy",
            "overriddenOn",
            "createdOn",
            "savedOn",
            "lastChangedOn"
        ]);
        expect(memberNames(types, "WorkflowsReviewStep")).toEqual([
            ...stepFields,
            "state",
            "owner",
            "comment",
            "pickedUserId",
            "candidateTeamIds",
            "candidateTeams",
            "assignmentSource",
            "assignment",
            "reachedOn",
            "startedOn",
            "finishedOn",
            "taskId",
            "runs",
            "issues",
            "assignments"
        ]);
        expect(memberNames(types, "WorkflowsStepRun")).toEqual([
            "taskId",
            "startedOn",
            "finishedOn",
            "outcome",
            "reason"
        ]);
        expect(memberNames(types, "WorkflowsStepRunInfo")).toEqual([
            "taskId",
            "status",
            "startedOn",
            "finishedOn",
            "iterations",
            "outcome",
            "reason"
        ]);
        expect(memberNames(types, "WorkflowsAiIssue")).toEqual([
            "fieldPath",
            "severity",
            "message",
            "suggestion"
        ]);
        expect(memberNames(types, "WorkflowsAssignmentEntry")).toEqual([
            "id",
            "kind",
            "userId",
            "userDisplayName",
            "assignedOn",
            "source",
            "ruleId",
            "by",
            "reason"
        ]);
        expect(memberNames(types, "WorkflowsAssignmentKind")).toEqual(["outcome", "skip"]);
        expect(memberNames(types, "WorkflowsViewerFlags")).toEqual([
            "canStart",
            "canTakeOver",
            "canApprove",
            "canReject",
            "canCancel",
            "canReassign",
            "canRestart"
        ]);
        expect(memberNames(types, "WorkflowsReviewWithFlags")).toEqual(["review", "flags"]);
        expect(memberNames(types, "WorkflowsBlockingReview")).toEqual([
            "reviewId",
            "model",
            "targetId",
            "targetRevisionId",
            "title",
            "stepPosition",
            "stepCount",
            "stepName"
        ]);
        expect(types.some(item => item.name === "WorkflowsReviewListKind")).toBe(false);
        expect(memberNames(types, "WorkflowsReviewListScope")).toEqual([
            "assignedToMe",
            "pool",
            "teamInReview",
            "myRequests",
            "all"
        ]);
        expect(memberNames(types, "WorkflowsReviewListState")).toEqual([
            "all",
            "inReview",
            "failed",
            "approved",
            "rejected",
            "overridden"
        ]);
        expect(memberNames(types, "WorkflowsReviewListSort")).toEqual([
            "lastChangedOn_ASC",
            "lastChangedOn_DESC",
            "title_ASC",
            "title_DESC"
        ]);
        // The review list filter is each app's own; the CMS one has a model id (R94).
        expect(types.some(item => item.name === "WorkflowsReviewListWhere")).toBe(false);
        expect(memberNames(types, "WorkflowsReviewPickInput")).toEqual(["stepId", "userId"]);
        expect(memberNames(types, "WorkflowsReviewsForDeleteAction")).toEqual(["trash", "delete"]);
        expect(memberNames(types, "WorkflowsReviewState")).toEqual([
            "inProgress",
            "approved",
            "rejected",
            "cancelled",
            "overridden"
        ]);
        expect(memberNames(types, "WorkflowsStepState")).toEqual([
            "pending",
            "awaiting",
            "inReview",
            "approved",
            "rejected",
            "failed",
            "overridden"
        ]);
    });
});
