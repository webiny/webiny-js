import { FeatureFlags } from "~/features/featureFlags/abstractions.js";
import type { SecurityRole } from "~/types/security.js";
import { Identity } from "~/features/security/IdentityContext/index.js";
import { TeamIdentity } from "~/features/security/IdentityContext/index.js";
import { PermissionsProcessor } from "./abstractions.js";
import type { ITenantPermission } from "./abstractions.js";
import { RolesRepository } from "~/features/security/roles/shared/abstractions.js";
import { TeamsRepository } from "~/features/security/teams/shared/abstractions.js";
import { getPermissionsFromRoles } from "~/features/security/utils/getPermissionsFromRoles.js";
import { AdminUsersRepository } from "~/features/users/shared/abstractions.js";

export type RoleId = string | undefined;
export type TeamId = string | undefined;

class GetPermissionsFromGroupsAndTeamsImpl implements PermissionsProcessor.Interface {
    constructor(
        private featureFlags: FeatureFlags.Interface,
        private usersRepository: AdminUsersRepository.Interface,
        private rolesRepository: RolesRepository.Interface,
        private teamsRepository: TeamsRepository.Interface
    ) {}

    async getPermissions(identity: Identity) {
        if (identity instanceof TeamIdentity) {
            return this.getTeamPermissions(identity);
        }

        const userResult = await this.usersRepository.get({ id: identity.id });
        if (userResult.isFail()) {
            return null;
        }

        const user = userResult.value;

        // Load roles that are associated with the current identity. Also load roles
        // that are assigned via one or more teams (if the Teams feature is enabled).
        const roleIds: RoleId[] = [];
        const teamIds: TeamId[] = [];

        roleIds.push(...(user.roles ?? []));

        const filteredRoleIds = roleIds.filter(Boolean) as string[];
        const dedupedRoleIds = Array.from(new Set(filteredRoleIds));

        const loadedRoles: SecurityRole[] = [];

        if (dedupedRoleIds.length > 0) {
            const rolesResult = await this.rolesRepository.list({
                where: { id_in: dedupedRoleIds }
            });

            const loadedRolesByIds = rolesResult.isOk() ? rolesResult.value : [];
            loadedRoles.push(...loadedRolesByIds);
        }

        if (this.featureFlags.get().isEnabled("advancedAccessControlLayer.teams")) {
            teamIds.push(...(user.teams ?? []));

            const filteredTeamIds = teamIds.filter(Boolean) as string[];
            const dedupedTeamIds = Array.from(new Set(filteredTeamIds));

            if (dedupedTeamIds.length > 0) {
                const teamsResult = await this.teamsRepository.list({
                    where: { id_in: dedupedTeamIds }
                });

                const loadedTeams = teamsResult.isOk() ? teamsResult.value : [];

                // Upon returning teams, we're filtering out team roles that were already loaded.
                // Also note that `team.roles` contains role IDs, not slugs.
                const roleIdsFromTeams = loadedTeams
                    .flatMap(team => team.roles)
                    .filter(roleId => {
                        const alreadyLoaded = loadedRoles.find(role => role.id === roleId);
                        return !alreadyLoaded;
                    });

                if (roleIdsFromTeams.length > 0) {
                    const moreRolesResult = await this.rolesRepository.list({
                        where: { id_in: roleIdsFromTeams }
                    });

                    const rolesFromTeams = moreRolesResult.isOk() ? moreRolesResult.value : [];
                    loadedRoles.push(...rolesFromTeams);
                }
            }
        }

        if (loadedRoles.length > 0) {
            return getPermissionsFromRoles(loadedRoles);
        }

        return null;
    }

    // An array, even an empty one, stops the authorizer from falling back to the parent tenant.
    private async getTeamPermissions(identity: TeamIdentity): Promise<ITenantPermission[]> {
        const teamsEnabled = this.featureFlags.get().isEnabled("advancedAccessControlLayer.teams");
        if (!teamsEnabled) {
            return [];
        }

        const teamResult = await this.teamsRepository.get({ id: identity.teamId });
        if (teamResult.isFail()) {
            return [];
        }

        const roleIds = teamResult.value.roles;
        if (roleIds.length === 0) {
            return [];
        }

        const rolesResult = await this.rolesRepository.list({ where: { id_in: roleIds } });
        if (rolesResult.isFail()) {
            return [];
        }

        return getPermissionsFromRoles(rolesResult.value);
    }
}

export const GetPermissionsFromIdentity = PermissionsProcessor.createImplementation({
    implementation: GetPermissionsFromGroupsAndTeamsImpl,
    dependencies: [FeatureFlags, AdminUsersRepository, RolesRepository, TeamsRepository]
});
