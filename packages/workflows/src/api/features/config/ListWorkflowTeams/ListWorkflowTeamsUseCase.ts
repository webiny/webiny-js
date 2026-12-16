import { Result } from "@webiny/feature/api";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ListTeamsUseCase } from "@webiny/api-core/features/security/teams/ListTeams/index.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import type { Team } from "@webiny/api-core/types/security.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { DEFAULT_TEAM_LIST_LIMIT } from "~/api/constants.js";
import { MAX_TEAM_LIST_LIMIT } from "~/api/constants.js";
import { TEAMS_FEATURE_FLAG } from "~/api/constants.js";
import type { WorkflowTeamSummary } from "~/api/domain/config/types.js";
import { WorkflowLookupError } from "~/api/domain/workflow/errors.js";
import { WorkflowValidationError } from "~/api/domain/workflow/errors.js";
import { WorkflowEditorAccess } from "~/api/features/permissions/WorkflowEditorAccess/index.js";
import { ListWorkflowTeamsUseCase as UseCase } from "./abstractions.js";

const compareTeams = (a: Team, b: Team): number => {
    return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
};

const toWorkflowTeams = (teams: Team[], users: AdminUser[]): WorkflowTeamSummary[] => {
    const counts = new Map<string, number>();
    for (const team of teams) {
        counts.set(team.id, 0);
    }
    for (const user of users) {
        for (const teamId of user.teams ?? []) {
            const count = counts.get(teamId);
            if (count !== undefined) {
                counts.set(teamId, count + 1);
            }
        }
    }
    return teams.map(team => {
        return { id: team.id, name: team.name, memberCount: counts.get(team.id) ?? 0 };
    });
};

class ListWorkflowTeamsUseCaseImpl implements UseCase.Interface {
    constructor(
        private editorAccess: WorkflowEditorAccess.Interface,
        private featureFlags: FeatureFlags.Interface,
        private identityContext: IdentityContext.Interface,
        private listTeams: ListTeamsUseCase.Interface,
        private listUsers: ListUsersUseCase.Interface
    ) {}

    async execute(input: UseCase.Input = {}): UseCase.Return {
        const access = await this.editorAccess.check("list teams");
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const ids = input.ids ? [...new Set(input.ids)] : null;
        if (ids && ids.length === 0) {
            return Result.ok({ teams: [], missingIds: [] });
        }
        if (ids && ids.length > MAX_TEAM_LIST_LIMIT) {
            return Result.fail(new WorkflowValidationError("Too many team ids."));
        }

        const teamsEnabled = this.featureFlags.get().isEnabled(TEAMS_FEATURE_FLAG);
        if (!teamsEnabled) {
            return Result.ok({ teams: [], missingIds: [] });
        }

        let listedTeams: Result<Team[], ListTeamsUseCase.Error>;
        try {
            listedTeams = await this.identityContext.withoutAuthorization(() => {
                return this.listTeams.execute(ids ? { where: { id_in: ids } } : {});
            });
        } catch (error) {
            return Result.fail(new WorkflowLookupError(error));
        }
        if (listedTeams.isFail()) {
            return Result.fail(new WorkflowLookupError(listedTeams.error));
        }

        const teams: Team[] = [];
        const missingIds: string[] = [];
        if (ids) {
            const byId = new Map(listedTeams.value.map(team => [team.id, team]));
            for (const id of ids) {
                const team = byId.get(id);
                if (team) {
                    teams.push(team);
                } else {
                    missingIds.push(id);
                }
            }
        } else {
            let requestedLimit = DEFAULT_TEAM_LIST_LIMIT;
            if (typeof input.limit === "number" && Number.isFinite(input.limit)) {
                requestedLimit = Math.floor(input.limit);
            }
            const limit = Math.min(Math.max(requestedLimit, 1), MAX_TEAM_LIST_LIMIT);

            const term = input.search?.trim().toLowerCase() ?? "";
            const found = listedTeams.value
                .filter(team => !term || team.name.toLowerCase().includes(term))
                .sort(compareTeams)
                .slice(0, limit);
            teams.push(...found);
        }

        if (teams.length === 0) {
            return Result.ok({ teams: [], missingIds });
        }

        const teamIds = teams.map(team => team.id);
        let listedUsers: Result<AdminUser[], ListUsersUseCase.Error>;
        try {
            listedUsers = await this.identityContext.withoutAuthorization(() => {
                return this.listUsers.execute({ where: { teams_in: teamIds } });
            });
        } catch (error) {
            return Result.fail(new WorkflowLookupError(error));
        }
        if (listedUsers.isFail()) {
            return Result.fail(new WorkflowLookupError(listedUsers.error));
        }

        return Result.ok({ teams: toWorkflowTeams(teams, listedUsers.value), missingIds });
    }
}

export const ListWorkflowTeamsUseCase = UseCase.createImplementation({
    implementation: ListWorkflowTeamsUseCaseImpl,
    dependencies: [
        WorkflowEditorAccess,
        FeatureFlags,
        IdentityContext,
        ListTeamsUseCase,
        ListUsersUseCase
    ]
});
