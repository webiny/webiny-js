import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TeamIdentity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FolderLevelPermissions } from "@webiny/api-aco/features/flp/FolderLevelPermissions/index.js";
import { GetDefaultPermissions } from "@webiny/api-aco/features/flp/FolderLevelPermissions/useCases/index.js";
import { GetFlpUseCase } from "@webiny/api-aco/features/flp/GetFlp/index.js";
import type { FolderPermission } from "@webiny/api-aco/types.js";
import { ReviewTeamLoader } from "~/api/features/identity/ReviewTeamLoader/index.js";
import type { FolderReadRule } from "../FolderReadRule.js";
import { CandidateFolderReadRules as Abstraction } from "./abstractions.js";

const TEAM_TARGET_PREFIX = "team:";
const ADMIN_TARGET_PREFIX = "admin:";
const NO_ACCESS = "no-access";

class CandidateFolderReadRulesImpl implements Abstraction.Interface {
    public constructor(
        private identityContext: IdentityContext.Interface,
        private folderLevelPermissions: FolderLevelPermissions.Interface,
        private teamLoader: ReviewTeamLoader.Interface,
        private getFlp?: GetFlpUseCase.Interface
    ) {}

    public create(params: Abstraction.Params): FolderReadRule {
        const usersById = new Map(params.users.map(user => [user.id, user]));
        let stored: Promise<FolderPermission[]> | null = null;
        let teamSlugs: Promise<Map<string, string>> | null = null;

        const loadStored = (): Promise<FolderPermission[]> => {
            if (!stored && this.getFlp) {
                stored = this.getFlp.execute(params.folderId).then(flp => flp?.permissions ?? []);
            }
            return stored ?? Promise.resolve([]);
        };
        const loadTeamSlugs = (): Promise<Map<string, string>> => {
            if (!teamSlugs) {
                const teamIds = params.users.flatMap(user => user.teams ?? []);
                teamSlugs = this.teamLoader.load(teamIds).then(loaded => {
                    const teams = loaded.isOk() ? loaded.value : [];
                    return new Map(teams.map(team => [team.id, team.slug]));
                });
            }
            return teamSlugs;
        };

        return {
            deniesIndividually: async (user: Abstraction.User): Promise<boolean> => {
                if (!this.getFlp) {
                    return false;
                }
                const stored = await loadStored();
                const noAccessTargets = stored
                    .filter(permission => permission.level === NO_ACCESS)
                    .map(permission => permission.target);
                if (noAccessTargets.includes(`${ADMIN_TARGET_PREFIX}${user.id}`)) {
                    return true;
                }
                const hasTeamNoAccess = noAccessTargets.some(target => {
                    return target.startsWith(TEAM_TARGET_PREFIX);
                });
                if (!hasTeamNoAccess) {
                    return false;
                }
                const slugs = await loadTeamSlugs();
                return (user.teams ?? []).some(teamId => {
                    const slug = slugs.get(teamId);
                    return !slug || noAccessTargets.includes(`${TEAM_TARGET_PREFIX}${slug}`);
                });
            },
            canReadFolder: async (folderId: string): Promise<boolean> => {
                if (folderId !== params.folderId) {
                    return false;
                }
                if (!this.getFlp) {
                    const permissions =
                        await this.folderLevelPermissions.getFolderLevelPermissions(folderId);
                    return this.folderLevelPermissions.canAccessFolderContent({
                        permissions,
                        rwd: "r"
                    });
                }
                const stored = await loadStored();
                let withDefaults: FolderPermission[];
                if (this.folderLevelPermissions.canUseTeams()) {
                    const identity = this.identityContext.getIdentity();
                    const permissions = [...stored];
                    const hasTeamGrants = stored.some(permission => {
                        return permission.target.startsWith(TEAM_TARGET_PREFIX);
                    });
                    let teamIds: string[];
                    if (identity instanceof TeamIdentity) {
                        teamIds = [identity.teamId];
                    } else {
                        teamIds = usersById.get(identity.id)?.teams ?? [];
                    }
                    if (hasTeamGrants && teamIds.length > 0) {
                        const slugs = await loadTeamSlugs();
                        for (const teamId of teamIds) {
                            const slug = slugs.get(teamId);
                            const teamPermission = stored.find(permission => {
                                return permission.target === `${TEAM_TARGET_PREFIX}${slug}`;
                            });
                            if (slug && teamPermission) {
                                permissions.push({
                                    target: `admin:${identity.id}`,
                                    level: teamPermission.level,
                                    inheritedFrom: `${TEAM_TARGET_PREFIX}${slug}`
                                });
                            }
                        }
                    }
                    const defaults = new GetDefaultPermissions(this.identityContext);
                    withDefaults = await defaults.execute(permissions);
                } else {
                    withDefaults = await this.folderLevelPermissions.getDefaultPermissions(stored);
                }
                return this.folderLevelPermissions.canAccessFolderContent({
                    permissions: withDefaults,
                    rwd: "r"
                });
            }
        };
    }
}

export const CandidateFolderReadRules = Abstraction.createImplementation({
    implementation: CandidateFolderReadRulesImpl,
    dependencies: [
        IdentityContext,
        FolderLevelPermissions,
        ReviewTeamLoader,
        [GetFlpUseCase, { optional: true }]
    ]
});
