import { createImplementation } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { TenantContext } from "~/features/tenancy/TenantContext/index.js";
import { TeamsRepository as RepositoryAbstraction } from "./abstractions.js";
import type { Team } from "./types.js";
import type { GetTeamInput } from "./types.js";
import type { ListTeamsInput } from "./types.js";
import { SecurityStorageOperations } from "~/features/security/shared/abstractions.js";
import { TeamsProvider } from "~/features/security/shared/abstractions.js";
import { TeamNotFoundError } from "./errors.js";
import { TeamStorageError } from "./errors.js";

class TeamsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private tenantContext: TenantContext.Interface,
        private storageOperations: SecurityStorageOperations.Interface,
        private teamsProvider: TeamsProvider.Interface
    ) {}

    async get(params: GetTeamInput): Promise<Result<Team, RepositoryAbstraction.Error>> {
        try {
            const tenant = this.tenantContext.getTenant();

            // First check plugin teams
            const pluginTeams = await this.teamsProvider.getTeams();
            const pluginTeam = pluginTeams.find(t => {
                // Match by ID or slug
                if (params.id && t.id === params.id) {
                    return true;
                }

                if (params.slug && t.slug === params.slug) {
                    return true;
                }

                return false;
            });

            if (pluginTeam) {
                return Result.ok(pluginTeam);
            }

            // Then check storage
            const team = await this.storageOperations.getTeam({
                where: {
                    ...params,
                    tenant: tenant.id
                }
            });

            if (team) {
                return Result.ok(team);
            }

            return Result.fail(new TeamNotFoundError());
        } catch (error) {
            return Result.fail(new TeamStorageError(error));
        }
    }

    async list(params: ListTeamsInput): Promise<Result<Team[], RepositoryAbstraction.Error>> {
        try {
            const tenant = this.tenantContext.getTenant();

            // Get teams from storage
            const teamsFromDatabase = await this.storageOperations.listTeams({
                where: {
                    tenant: tenant.id,
                    ...params.where
                },
                sort: params.sort || ["createdOn_ASC"]
            });

            // Get teams from plugins
            const pluginTeams = await this.teamsProvider.getTeams();
            const teamsFromPlugins = pluginTeams.filter(team => {
                // Apply where filters if provided
                const { id_in, slug_in } = params.where || {};
                if (id_in && !id_in.includes(team.id)) {
                    return false;
                }
                if (slug_in && !slug_in.includes(team.slug)) {
                    return false;
                }

                return true;
            });

            // Plugin teams come first (they don't have createdOn), then database teams
            return Result.ok([...teamsFromPlugins, ...teamsFromDatabase]);
        } catch (error) {
            return Result.fail(new TeamStorageError(error));
        }
    }

    async create(team: Team): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            const tenant = this.tenantContext.getTenant();
            await this.storageOperations.createTeam({ team: { ...team, tenant: tenant.id } });
            return Result.ok();
        } catch (error) {
            return Result.fail(new TeamStorageError(error));
        }
    }

    async update(team: Team): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            const tenant = this.tenantContext.getTenant();
            const teamWithTenant = { ...team, tenant: tenant.id };
            await this.storageOperations.updateTeam({
                team: teamWithTenant,
                original: teamWithTenant
            });
            return Result.ok();
        } catch (error) {
            return Result.fail(new TeamStorageError(error));
        }
    }

    async delete(team: Team): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            const tenant = this.tenantContext.getTenant();
            await this.storageOperations.deleteTeam({ team: { ...team, tenant: tenant.id } });
            return Result.ok();
        } catch (error) {
            return Result.fail(new TeamStorageError(error));
        }
    }
}

export const TeamsRepository = createImplementation({
    abstraction: RepositoryAbstraction,
    implementation: TeamsRepositoryImpl,
    dependencies: [TenantContext, SecurityStorageOperations, TeamsProvider]
});
