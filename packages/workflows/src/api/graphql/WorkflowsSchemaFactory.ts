import { ReviewStepConfigReader } from "~/api/domain/workflow/ReviewStepConfigReader.js";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse } from "@webiny/api-graphql";
import { ListErrorResponse } from "@webiny/api-graphql";
import { ListResponse } from "@webiny/api-graphql";
import { Response } from "@webiny/api-graphql";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";
import { GetWorkflowSettingsForEditorUseCase } from "~/api/features/config/GetWorkflowSettingsForEditor/index.js";
import { SaveWorkflowSettingsForEditorUseCase } from "~/api/features/config/SaveWorkflowSettingsForEditor/index.js";
import { ListAutomationDefinitionsUseCase } from "~/api/features/config/ListAutomationDefinitions/index.js";
import { ListWorkflowAiToolsUseCase } from "~/api/features/config/ListWorkflowAiTools/index.js";
import { ListWorkflowNotificationTransportsUseCase } from "~/api/features/config/ListWorkflowNotificationTransports/index.js";
import { ListWorkflowStepTypesUseCase } from "~/api/features/config/ListWorkflowStepTypes/index.js";
import { ListWorkflowUsersUseCase } from "~/api/features/config/ListWorkflowUsers/index.js";
import { ListWorkflowTeamsUseCase } from "~/api/features/config/ListWorkflowTeams/index.js";
import { StepTypeRegistryService } from "~/api/features/stepTypes/StepTypeRegistryService/index.js";
import { ListReviewCandidateTeamsUseCase } from "~/api/features/review/ListReviewCandidateTeams/index.js";
import { ListReviewsAcrossAppsUseCase } from "~/api/features/review/ListReviewsAcrossApps/index.js";
import type { WorkflowExclusion } from "~/api/domain/settings/types.js";
import type { WorkflowSettingsInput } from "~/api/domain/settings/types.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";

interface GetSettingsArgs {
    includeExpired?: boolean | null;
}

interface ExclusionInputArgs {
    userId: string;
    reason?: string | null;
    endsOn?: string | null;
}

interface SettingsInputArgs {
    exclusions?: ExclusionInputArgs[] | null;
}

interface UpdateSettingsArgs {
    data: SettingsInputArgs;
}

interface CandidateTeamsParent {
    candidateTeamIds?: string[] | null;
}

interface CandidateTeamsResolverArgs {
    parent: CandidateTeamsParent;
}

interface StepCandidateTeamsParent {
    teamIds?: string[] | null;
}

interface StepCandidateTeamsResolverArgs {
    parent: StepCandidateTeamsParent;
}

interface ListedUserTeamsParent {
    teamIds?: string[] | null;
}

interface ListedUserTeamsResolverArgs {
    parent: ListedUserTeamsParent;
}

interface WorkflowStepParent {
    type?: string | null;
    config?: unknown;
}

interface WorkflowStepCandidateTeamsResolverArgs {
    parent: WorkflowStepParent;
}

interface StepTypeTitleResolverArgs {
    parent: WorkflowStepParent;
}

interface ListSearchArgs {
    search?: string | null;
    ids?: string[] | null;
    limit?: number | null;
}

interface ListUsersArgs extends ListSearchArgs {
    teamIds?: string[] | null;
}

const toWorkflowSettings = (input: SettingsInputArgs): WorkflowSettingsInput => {
    const settings: WorkflowSettingsInput = {};
    if (input.exclusions) {
        settings.exclusions = input.exclusions.map((exclusion): WorkflowExclusion => {
            const mapped: WorkflowExclusion = { userId: exclusion.userId };
            if (exclusion.reason) {
                mapped.reason = exclusion.reason;
            }
            if (exclusion.endsOn) {
                mapped.endsOn = exclusion.endsOn;
            }
            return mapped;
        });
    }
    return settings;
};

const SHARED_TYPE_DEFS = `
    type WorkflowsError {
        code: String
        message: String
        data: JSON
        stack: String
    }

    type WorkflowsListMeta {
        cursor: String
        hasMoreItems: Boolean!
    }

    type WorkflowsBooleanResponse {
        data: Boolean
        error: WorkflowsError
    }

    type WorkflowsActor {
        type: String!
        id: ID!
        displayName: String!
        identityType: String
    }

    "A user as the workflows screens see one: no email, roles or teams."
    type WorkflowsUser {
        id: ID!
        displayName: String!
    }

    "A team as the review screens name one: id and name only."
    type WorkflowsTeam {
        id: ID!
        name: String!
    }

    "A member of a step's teams. excludedReason is null unless the viewer has editor or reassign."
    type WorkflowsStepCandidate {
        id: ID!
        displayName: String!
        excluded: Boolean!
        excludedReason: String
        "The names of the member's teams among the step's teams, in the step's order."
        teams: [String!]!
    }

    "notEvaluated is a rule after the deciding one."
    enum WorkflowsRoutingTraceOutcome {
        matched
        notMatched
        skipped
        notEvaluated
    }

    "A rule condition the editor can name when a rule does not match."
    enum WorkflowsRoutingCondition {
        requesterUser
        requesterTeam
        folder
    }

    type WorkflowsRoutingTraceEntry {
        ruleId: String!
        outcome: WorkflowsRoutingTraceOutcome!
        reason: String
        "The conditions that failed; empty unless the rule did not match."
        failedConditions: [WorkflowsRoutingCondition!]!
    }

    "A person routing skipped. displayName is null for a user outside the step's teams."
    type WorkflowsRoutingSkip {
        userId: ID!
        displayName: String
        reason: String!
    }

    "What routing would do with an unsaved step config. No load numbers."
    type WorkflowsRoutingInspection {
        owner: WorkflowsUser
        source: String!
        ruleId: String
        "The step's configured strategy."
        strategy: String!
        "Every rule, in order."
        trace: [WorkflowsRoutingTraceEntry!]!
        skipped: [WorkflowsRoutingSkip!]!
        "The team a matched team-target rule narrowed the candidates to; null otherwise."
        narrowedTeamId: ID
        "The first three candidates in the strategy's order; empty when a rule chose the owner or nobody is eligible."
        candidateIds: [ID!]!
        "All candidates of the strategy."
        candidateCount: Int!
    }

    type WorkflowsStepNotification {
        id: String!
    }

    type WorkflowsStep {
        id: ID!
        title: String!
        color: String!
        description: String
        type: String!
        "The title of the registered step type; null when no such type is registered."
        typeTitle: String
        notifications: [WorkflowsStepNotification!]!
        "Readers without the workflows editor permission get a review step's teams, strategy and allowManualPick only (no rules), and null for other step types."
        config: JSON
        "The teams of a review step by name, in the step's order; empty for every other step type."
        candidateTeams: [WorkflowsTeam!]!
    }

    type WorkflowsWorkflow {
        id: ID!
        name: String!
        models: [String!]!
        steps: [WorkflowsStep!]!
        createdOn: DateTime!
        savedOn: DateTime!
        createdBy: WorkflowsActor!
        savedBy: WorkflowsActor!
    }

    input WorkflowsStepNotificationInput {
        id: String!
    }

    input WorkflowsStepInput {
        id: ID!
        title: String!
        color: String!
        description: String
        type: String!
        notifications: [WorkflowsStepNotificationInput!]!
        config: JSON
    }

    input WorkflowsWorkflowInput {
        id: ID!
        name: String!
        models: [String!]!
        steps: [WorkflowsStepInput!]!
    }

    enum WorkflowsReviewState {
        inProgress
        approved
        rejected
        cancelled
        overridden
    }

    enum WorkflowsStepState {
        pending
        awaiting
        inReview
        approved
        rejected
        failed
        overridden
    }

    enum WorkflowsAssignmentKind {
        outcome
        skip
    }

    type WorkflowsReviewStepAssignment {
        source: String!
        ruleId: String
        reason: String
        by: WorkflowsActor
    }

    type WorkflowsAssignmentEntry {
        id: ID!
        kind: WorkflowsAssignmentKind!
        userId: String
        "The display name of the user, read with the entries. Null when the entry has no user, the user no longer exists or the names could not be read."
        userDisplayName: String
        assignedOn: DateTime!
        source: String!
        "The rule that decided or was skipped."
        ruleId: String
        by: WorkflowsActor
        reason: String
    }

    type WorkflowsStepRun {
        "The earlier attempt's background task id; null when its reach failed before a task started."
        taskId: String
        startedOn: DateTime!
        finishedOn: DateTime
        "approved, rejected or failed."
        outcome: String
        reason: String
    }

    "The background task of one step attempt as workflows shows it: never the task's input, output or logs."
    type WorkflowsStepRunInfo {
        taskId: ID!
        "pending, running, done, failed or aborted."
        status: String!
        startedOn: DateTime
        finishedOn: DateTime
        "How many times the step's runner ran; the waits for the task id are not counted."
        iterations: Int!
        "approved, rejected or failed; null while the attempt runs."
        outcome: String
        "The fixed failure text of a failed attempt; null otherwise."
        reason: String
    }

    type WorkflowsAiIssue {
        "A dotted path into the target; null when the finding is about the whole target."
        fieldPath: String
        "error, warning or info."
        severity: String!
        message: String!
        suggestion: String
    }

    type WorkflowsReviewStep {
        id: ID!
        title: String!
        color: String!
        description: String
        type: String!
        "The title of the registered step type; null when no such type is registered."
        typeTitle: String
        notifications: [WorkflowsStepNotification!]!
        state: WorkflowsStepState!
        owner: WorkflowsActor
        comment: String
        pickedUserId: String
        candidateTeamIds: [String!]!
        "The candidate teams by name. A team that no longer exists is left out; an empty list when the names could not be read."
        candidateTeams: [WorkflowsTeam!]!
        assignmentSource: String
        assignment: WorkflowsReviewStepAssignment
        reachedOn: DateTime
        startedOn: DateTime
        finishedOn: DateTime
        "The current attempt's background task id; null on a review step and before an automation starts."
        taskId: String
        "Earlier attempts of the step, oldest first."
        runs: [WorkflowsStepRun!]!
        "The findings of an AI decision; empty for every other step."
        issues: [WorkflowsAiIssue!]!
        "Assignment-log entries of this step, newest first. Only on a single review read; skip entries need editor or reassign."
        assignments: [WorkflowsAssignmentEntry!]
    }

    type WorkflowsReviewTargetFolder {
        id: ID!
        type: String!
    }

    type WorkflowsReviewTargetAuthor {
        id: ID!
        displayName: String!
    }

    type WorkflowsReviewTargetContext {
        folder: WorkflowsReviewTargetFolder
        modelId: String!
        title: String!
        "The content type's name when the review was requested. Null for older reviews."
        contentTypeName: String
        author: WorkflowsReviewTargetAuthor!
    }

    type WorkflowsReviewWorkflow {
        name: String!
        models: [String!]!
    }

    type WorkflowsReview {
        id: ID!
        workflowId: ID!
        model: String!
        targetId: ID!
        targetRevisionId: ID!
        title: String!
        isActive: Boolean!
        state: WorkflowsReviewState!
        currentStepId: String
        currentStepState: WorkflowsStepState
        currentStepType: String
        currentOwnerId: String
        currentCandidateTeamIds: [String!]!
        targetContext: WorkflowsReviewTargetContext!
        workflow: WorkflowsReviewWorkflow!
        steps: [WorkflowsReviewStep!]!
        "The requester."
        createdBy: WorkflowsActor!
        "Who cancelled the review. Null unless the review is cancelled, and for reviews cancelled before this was recorded."
        cancelledBy: WorkflowsActor
        "Who force published the target while the review was not approved. Null unless the review is overridden."
        overriddenBy: WorkflowsActor
        "When the review was overridden. Null unless the review is overridden."
        overriddenOn: DateTime
        createdOn: DateTime!
        savedOn: DateTime!
        lastChangedOn: DateTime!
    }

    type WorkflowsViewerFlags {
        canStart: Boolean!
        canTakeOver: Boolean!
        canApprove: Boolean!
        canReject: Boolean!
        canCancel: Boolean!
        canReassign: Boolean!
        canRestart: Boolean!
    }

    type WorkflowsReviewWithFlags {
        review: WorkflowsReview!
        flags: WorkflowsViewerFlags!
    }

    "A review in progress that blocks trashing or deleting its content: the content reference, its title and where the review stands. Nothing else of the review."
    type WorkflowsBlockingReview {
        reviewId: ID!
        "Namespace id, e.g. cms.article."
        model: String!
        targetId: ID!
        targetRevisionId: ID!
        title: String!
        "1-based position of the current step."
        stepPosition: Int!
        stepCount: Int!
        stepName: String!
    }

    "Whose reviews a list shows. all: every review with reassign, else the reviews that involve the viewer."
    enum WorkflowsReviewListScope {
        assignedToMe
        pool
        teamInReview
        myRequests
        all
    }

    "Where the listed reviews are; applies to every scope."
    enum WorkflowsReviewListState {
        all
        inReview
        failed
        approved
        rejected
        overridden
    }

    enum WorkflowsReviewListSort {
        lastChangedOn_ASC
        lastChangedOn_DESC
        title_ASC
        title_DESC
    }

    input WorkflowsReviewPickInput {
        stepId: String!
        userId: String!
    }

    enum WorkflowsReviewsForDeleteAction {
        trash
        delete
    }
`;

const ROOT_TYPE_DEFS = `
    type WorkflowsExclusion {
        userId: String!
        reason: String
        endsOn: DateTime
    }

    type WorkflowsSettings {
        exclusions: [WorkflowsExclusion!]!
    }

    type WorkflowsSettingsResponse {
        data: WorkflowsSettings
        error: WorkflowsError
    }

    input WorkflowsExclusionInput {
        userId: String!
        reason: String
        "ISO datetime in UTC."
        endsOn: String
    }

    input WorkflowsSettingsInput {
        exclusions: [WorkflowsExclusionInput!]
    }

    type WorkflowsStepType {
        type: String!
        title: String!
        available: Boolean!
        unavailableReason: String
        "JSON schema of the step config; null when the type has no editable config."
        configSchema: JSON
    }

    type WorkflowsStepTypeListResponse {
        data: [WorkflowsStepType!]
        error: WorkflowsError
    }

    type WorkflowsAutomationDefinition {
        id: String!
        name: String!
        "Where it may be used: '*', '<app>.*' or exact namespace ids."
        models: [String!]!
        "JSON schema of the settings the workflow author fills in when adding the step."
        settingsSchema: JSON
        "The name of the one top-level setting that identifies what the step does; null when the definition has none."
        keySetting: String
    }

    type WorkflowsAutomationDefinitionListResponse {
        data: [WorkflowsAutomationDefinition!]
        error: WorkflowsError
    }

    type WorkflowsAiTool {
        "The name a step stores in its tool allowlist."
        name: String!
        title: String!
        "What the tool does; the model reads the same text."
        description: String!
        "The plain name the step editor shows."
        label: String!
        "One sentence on what the tool does, shown in the step editor."
        summary: String!
        "True when the tool writes or updates the content under review."
        changesContent: Boolean!
    }

    type WorkflowsAiToolListResponse {
        data: [WorkflowsAiTool!]
        error: WorkflowsError
    }

    type WorkflowsNotificationTransport {
        "The id a step stores in its notifications."
        id: ID!
        title: String!
        "What the transport does; null when it has no description."
        description: String
    }

    type WorkflowsNotificationTransportListResponse {
        data: [WorkflowsNotificationTransport!]
        error: WorkflowsError
    }

    "A user as the workflow editor lists one: id, display name and the ids of the user's teams, which are empty while teams are off."
    type WorkflowsListedUser {
        id: ID!
        displayName: String!
        teamIds: [String!]!
        "The user's teams by name, sorted by name; a team that no longer exists is left out."
        teams: [WorkflowsTeam!]!
    }

    type WorkflowsUserListResult {
        users: [WorkflowsListedUser!]!
        "Requested ids with no user; empty for a search."
        missingIds: [String!]!
    }

    type WorkflowsUserListResponse {
        data: WorkflowsUserListResult
        error: WorkflowsError
    }

    "A team as the workflow editor lists one: id, name and the number of admin users in it."
    type WorkflowsTeamSummary {
        id: ID!
        name: String!
        memberCount: Int!
    }

    type WorkflowsTeamListResult {
        teams: [WorkflowsTeamSummary!]!
        "Requested ids with no team; empty for a search."
        missingIds: [String!]!
    }

    type WorkflowsTeamListResponse {
        data: WorkflowsTeamListResult
        error: WorkflowsError
    }

    "Whose reviews the list across apps shows."
    enum WorkflowsReviewsAcrossAppsScope {
        assignedToMe
        pool
        myRequests
    }

    input WorkflowsReviewsAcrossAppsWhere {
        titleContains: String
        "Default all."
        state: WorkflowsReviewListState
    }

    type WorkflowsReviewsAcrossAppsResponse {
        data: [WorkflowsReviewWithFlags!]
        meta: WorkflowsListMeta
        error: WorkflowsError
    }

    type WorkflowsQuery {
        getSettings(includeExpired: Boolean): WorkflowsSettingsResponse!
        listStepTypes: WorkflowsStepTypeListResponse!
        listAutomationDefinitions: WorkflowsAutomationDefinitionListResponse!
        listAiTools: WorkflowsAiToolListResponse!
        listNotificationTransports: WorkflowsNotificationTransportListResponse!
        "Search by display name or email (limit 50 by default, at most 200), narrow to the members of teams with teamIds, or look up ids. An ids lookup ignores search, limit and teamIds."
        listUsers(
            search: String
            ids: [String!]
            limit: Int
            teamIds: [String!]
        ): WorkflowsUserListResponse!
        "Search by team name (limit 50 by default, at most 200), or look up at most 200 ids."
        listTeams(search: String, ids: [String!], limit: Int): WorkflowsTeamListResponse!
        "The viewer's reviews in every app, as each app's own review list would show them."
        listReviewsAcrossApps(
            scope: WorkflowsReviewsAcrossAppsScope!
            where: WorkflowsReviewsAcrossAppsWhere
            sort: WorkflowsReviewListSort
            limit: Int
            after: String
        ): WorkflowsReviewsAcrossAppsResponse!
    }

    type WorkflowsMutation {
        updateSettings(data: WorkflowsSettingsInput!): WorkflowsSettingsResponse!
    }

    extend type Query {
        workflows: WorkflowsQuery!
    }

    extend type Mutation {
        workflows: WorkflowsMutation!
    }
`;

class WorkflowsSchemaFactoryImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("workflows/WorkflowsSchemaFactory");

    public async execute(builder: GraphQLSchemaFactory.SchemaBuilder): GraphQLSchemaFactory.Return {
        builder.addTypeDefs(SHARED_TYPE_DEFS);
        builder.addTypeDefs(ROOT_TYPE_DEFS);

        builder.addResolver({
            path: "WorkflowsReviewStep.candidateTeams",
            dependencies: [ListReviewCandidateTeamsUseCase],
            resolver: (listTeams: ListReviewCandidateTeamsUseCase.Interface) => {
                return async ({ parent }: CandidateTeamsResolverArgs) => {
                    const result = await listTeams.execute({
                        teamIds: parent.candidateTeamIds ?? []
                    });
                    if (result.isFail()) {
                        return [];
                    }
                    return result.value;
                };
            }
        });

        builder.addResolver({
            path: "WorkflowsStepCandidate.teams",
            dependencies: [ListReviewCandidateTeamsUseCase],
            resolver: (listTeams: ListReviewCandidateTeamsUseCase.Interface) => {
                return async ({ parent }: StepCandidateTeamsResolverArgs) => {
                    const teamIds = parent.teamIds ?? [];
                    const result = await listTeams.execute({ teamIds });
                    if (result.isFail()) {
                        return [];
                    }
                    const names = new Map(result.value.map(team => [team.id, team.name]));
                    return teamIds.flatMap(teamId => names.get(teamId) ?? []);
                };
            }
        });

        builder.addResolver({
            path: "WorkflowsListedUser.teams",
            dependencies: [ListReviewCandidateTeamsUseCase],
            resolver: (listTeams: ListReviewCandidateTeamsUseCase.Interface) => {
                return async ({ parent }: ListedUserTeamsResolverArgs) => {
                    const result = await listTeams.execute({ teamIds: parent.teamIds ?? [] });
                    if (result.isFail()) {
                        return [];
                    }
                    return [...result.value].sort((a, b) => a.name.localeCompare(b.name));
                };
            }
        });

        builder.addResolver({
            path: "WorkflowsStep.typeTitle",
            dependencies: [StepTypeRegistryService],
            resolver: (registry: StepTypeRegistryService.Interface) => {
                return ({ parent }: StepTypeTitleResolverArgs) => {
                    const stepType = registry.get(parent.type ?? "");
                    return stepType ? stepType.title : null;
                };
            }
        });

        builder.addResolver({
            path: "WorkflowsReviewStep.typeTitle",
            dependencies: [StepTypeRegistryService],
            resolver: (registry: StepTypeRegistryService.Interface) => {
                return ({ parent }: StepTypeTitleResolverArgs) => {
                    const stepType = registry.get(parent.type ?? "");
                    return stepType ? stepType.title : null;
                };
            }
        });

        builder.addResolver({
            path: "WorkflowsStep.candidateTeams",
            dependencies: [ListReviewCandidateTeamsUseCase],
            resolver: (listTeams: ListReviewCandidateTeamsUseCase.Interface) => {
                return async ({ parent }: WorkflowStepCandidateTeamsResolverArgs) => {
                    if (parent.type !== REVIEW_STEP_TYPE) {
                        return [];
                    }
                    const config = ReviewStepConfigReader.parse(parent.config);
                    if (!config) {
                        return [];
                    }
                    const result = await listTeams.execute({ teamIds: config.teams });
                    if (result.isFail()) {
                        return [];
                    }
                    const teams = new Map(result.value.map(team => [team.id, team]));
                    return config.teams.flatMap(teamId => teams.get(teamId) ?? []);
                };
            }
        });

        builder.addResolver({
            path: "Query.workflows",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver({
            path: "Mutation.workflows",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver<GetSettingsArgs>({
            path: "WorkflowsQuery.getSettings",
            dependencies: [GetWorkflowSettingsForEditorUseCase, Logger],
            resolver: (
                getSettings: GetWorkflowSettingsForEditorUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await getSettings.execute({
                        includeExpired: args.includeExpired === true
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

        builder.addResolver({
            path: "WorkflowsQuery.listStepTypes",
            dependencies: [ListWorkflowStepTypesUseCase, Logger],
            resolver: (
                listStepTypes: ListWorkflowStepTypesUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async () => {
                    const result = await listStepTypes.execute();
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

        builder.addResolver({
            path: "WorkflowsQuery.listAutomationDefinitions",
            dependencies: [ListAutomationDefinitionsUseCase, Logger],
            resolver: (
                listAutomations: ListAutomationDefinitionsUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async () => {
                    const result = await listAutomations.execute();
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

        builder.addResolver({
            path: "WorkflowsQuery.listAiTools",
            dependencies: [ListWorkflowAiToolsUseCase, Logger],
            resolver: (
                listAiTools: ListWorkflowAiToolsUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async () => {
                    const result = await listAiTools.execute();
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

        builder.addResolver({
            path: "WorkflowsQuery.listNotificationTransports",
            dependencies: [ListWorkflowNotificationTransportsUseCase, Logger],
            resolver: (
                listTransports: ListWorkflowNotificationTransportsUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async () => {
                    const result = await listTransports.execute();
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

        builder.addResolver<ListUsersArgs>({
            path: "WorkflowsQuery.listUsers",
            dependencies: [ListWorkflowUsersUseCase, Logger],
            resolver: (listUsers: ListWorkflowUsersUseCase.Interface, logger: Logger.Interface) => {
                return async ({ args }) => {
                    const result = await listUsers.execute({
                        search: args.search,
                        ids: args.ids,
                        limit: args.limit,
                        teamIds: args.teamIds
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

        builder.addResolver<ListSearchArgs>({
            path: "WorkflowsQuery.listTeams",
            dependencies: [ListWorkflowTeamsUseCase, Logger],
            resolver: (listTeams: ListWorkflowTeamsUseCase.Interface, logger: Logger.Interface) => {
                return async ({ args }) => {
                    const result = await listTeams.execute({
                        search: args.search,
                        ids: args.ids,
                        limit: args.limit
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

        builder.addResolver<ListReviewsAcrossAppsUseCase.Input>({
            path: "WorkflowsQuery.listReviewsAcrossApps",
            dependencies: [ListReviewsAcrossAppsUseCase, Logger],
            resolver: (
                listReviews: ListReviewsAcrossAppsUseCase.Interface,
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

        builder.addResolver<UpdateSettingsArgs>({
            path: "WorkflowsMutation.updateSettings",
            dependencies: [SaveWorkflowSettingsForEditorUseCase, Logger],
            resolver: (
                saveSettings: SaveWorkflowSettingsForEditorUseCase.Interface,
                logger: Logger.Interface
            ) => {
                return async ({ args }) => {
                    const result = await saveSettings.execute(toWorkflowSettings(args.data));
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

export const WorkflowsSchemaFactory = GraphQLSchemaFactory.createImplementation({
    implementation: WorkflowsSchemaFactoryImpl,
    dependencies: []
});
