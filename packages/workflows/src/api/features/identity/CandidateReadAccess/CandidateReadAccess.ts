import {
    AuthenticatedIdentity,
    IdentityContext,
    TeamIdentity,
    type Identity
} from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { RawAssumePermissions } from "@webiny/api-core/features/requestContext/index.js";
import { TeamReadShortcut } from "~/api/features/identity/TeamReadShortcut/index.js";
import { CandidateReadAccess as Abstraction } from "./abstractions.js";

/**
 * The candidate's identity is built like the platform's own background identities
 * (`TaskControl`, `ExecuteScheduledActionUseCase`): an `admin` identity with tenant access, whose
 * roles and teams the authorizers load by id. Differences from a real login, accepted (A20):
 * - Only users listed as admin users of the current tenant are evaluated: the caller passes the
 *   user it listed (R68), so nothing is read here. A user without roles in this tenant still gets
 *   `RolesTeamsAuthorizer`'s parent-tenant fallback, as at login.
 * - A custom identity provider's `canAccessTenant` rule is not re-run; the stored user record is
 *   the membership proof.
 * - Roles and teams are the stored ones, synced from the identity provider at the user's last
 *   login (`ExternalIdpUserSyncHandler`).
 * One identity object per tenant and user is kept for the request, so api-core's permission cache
 * (keyed by identity object and tenant, R69) loads each candidate once.
 *
 * Team shortcut (P14): permissions are additive, so a team whose roles grant the read grants it to
 * every member. A team shared by two or more users is checked once as a `TeamIdentity`, and its
 * members are readable without a load of their own, unless the folder's stored permissions deny
 * them individually. Everyone else, and every call the shortcut cannot vouch for, is checked as
 * the user: a `limit`, a check that is not marked `teamCheck`, a preview of another role or team,
 * the teams flag off, or a project that turned the shortcut off (`TeamReadShortcut`). A team check
 * is two reads (the team, then its roles), run in batches of ten like the user checks.
 */
const READ_CHECK_BATCH_SIZE = 10;

class CandidateReadAccessImpl implements Abstraction.Interface {
    private readonly identities = new Map<string, Identity>();
    // Apart from `identities`: a user id may be any string, including `team:<id>`.
    private readonly teamIdentities = new Map<string, TeamIdentity>();

    public constructor(
        private identityContext: IdentityContext.Interface,
        private tenantContext: TenantContext.Interface,
        private featureFlags: FeatureFlags.Interface,
        private teamReadShortcut: TeamReadShortcut.Interface,
        private rawAssumePermissions?: RawAssumePermissions.Interface
    ) {}

    public async filterReadable(params: Abstraction.ReadParams): Promise<string[]> {
        const viaTeams = await this.readableThroughTeams(params);
        const remaining = params.users.filter(user => !viaTeams.has(user.id));
        const viaUsers = await this.readableAsUsers(remaining, params);
        const readable = new Set([...viaTeams, ...viaUsers]);
        const ordered = params.users.filter(user => readable.has(user.id));
        return ordered.map(user => user.id);
    }

    private async readableAsUsers(
        users: Abstraction.User[],
        params: Abstraction.ReadParams
    ): Promise<string[]> {
        const limit = params.limit;
        const batchSize = Math.min(READ_CHECK_BATCH_SIZE, limit ?? READ_CHECK_BATCH_SIZE);
        const readable: string[] = [];
        for (let start = 0; start < users.length; start += batchSize) {
            const batch = users.slice(start, start + batchSize);
            // oxlint-disable-next-line no-await-in-loop -- one parallel batch of read checks at a time; a limited call stops early.
            const answers = await Promise.all(batch.map(user => this.checkAs(user, params.check)));
            batch.forEach((user, index) => {
                if (answers[index]) {
                    readable.push(user.id);
                }
            });
            if (limit !== undefined && readable.length >= limit) {
                break;
            }
        }
        return limit === undefined ? readable : readable.slice(0, limit);
    }

    private async readableThroughTeams(params: Abstraction.ReadParams): Promise<Set<string>> {
        const readable = new Set<string>();
        if (!this.canUseTeamCheck(params)) {
            return readable;
        }
        const teamIds = this.sharedTeamIds(params.users);
        const passing = await this.passingTeamIds(teamIds, params.check);
        if (passing.size === 0) {
            return readable;
        }
        const members = params.users.filter(user => {
            return (user.teams ?? []).some(teamId => passing.has(teamId));
        });
        const denied = await Promise.all(
            members.map(user => this.deniedIndividually(user, params))
        );
        members.forEach((user, index) => {
            if (!denied[index]) {
                readable.add(user.id);
            }
        });
        return readable;
    }

    private canUseTeamCheck(params: Abstraction.ReadParams): boolean {
        if (!params.teamCheck || params.limit !== undefined) {
            return false;
        }
        if (!this.teamReadShortcut.isEnabled()) {
            return false;
        }
        const teamsEnabled = this.featureFlags.get().isEnabled("advancedAccessControlLayer.teams");
        const previewing = this.rawAssumePermissions?.get() ?? null;
        return teamsEnabled && previewing === null;
    }

    private sharedTeamIds(users: Abstraction.User[]): string[] {
        const counts = new Map<string, number>();
        for (const user of users) {
            for (const teamId of new Set(user.teams ?? [])) {
                counts.set(teamId, (counts.get(teamId) ?? 0) + 1);
            }
        }
        return [...counts.entries()].filter(([, count]) => count >= 2).map(([teamId]) => teamId);
    }

    private async passingTeamIds(
        teamIds: string[],
        check: () => Promise<boolean>
    ): Promise<Set<string>> {
        const passing = new Set<string>();
        for (let start = 0; start < teamIds.length; start += READ_CHECK_BATCH_SIZE) {
            const batch = teamIds.slice(start, start + READ_CHECK_BATCH_SIZE);
            // oxlint-disable-next-line no-await-in-loop -- one parallel batch of team checks at a time.
            const answers = await Promise.all(batch.map(teamId => this.checkAsTeam(teamId, check)));
            batch.forEach((teamId, index) => {
                if (answers[index]) {
                    passing.add(teamId);
                }
            });
        }
        return passing;
    }

    // A failed folder rule read counts as a denial: the user is then checked as themselves.
    private async deniedIndividually(
        user: Abstraction.User,
        params: Abstraction.ReadParams
    ): Promise<boolean> {
        if (!params.folderRule) {
            return false;
        }
        try {
            return await params.folderRule.deniesIndividually(user);
        } catch {
            return true;
        }
    }

    private checkAsTeam(teamId: string, check: () => Promise<boolean>): Promise<boolean> {
        return this.checkAsIdentity(() => this.teamIdentity(teamId), check);
    }

    private checkAs(user: Abstraction.User, check: () => Promise<boolean>): Promise<boolean> {
        return this.checkAsIdentity(() => this.userIdentity(user), check);
    }

    private userIdentity(user: Abstraction.User): Identity {
        const key = `${this.tenantContext.getTenant().id}:${user.id}`;
        let identity = this.identities.get(key);
        if (!identity) {
            identity = new AuthenticatedIdentity({
                id: user.id,
                displayName: user.displayName,
                type: "admin",
                context: { canAccessTenant: true }
            });
            this.identities.set(key, identity);
        }
        return identity;
    }

    private teamIdentity(teamId: string): TeamIdentity {
        const key = `${this.tenantContext.getTenant().id}:${teamId}`;
        let identity = this.teamIdentities.get(key);
        if (!identity) {
            identity = new TeamIdentity(teamId);
            this.teamIdentities.set(key, identity);
        }
        return identity;
    }

    private async checkAsIdentity(
        resolve: () => Identity,
        check: () => Promise<boolean>
    ): Promise<boolean> {
        try {
            const identity = resolve();
            return await this.identityContext.withIdentity(identity, () => {
                return this.identityContext.withAuthorization(check);
            });
        } catch {
            return false;
        }
    }
}

export const CandidateReadAccess = Abstraction.createImplementation({
    implementation: CandidateReadAccessImpl,
    dependencies: [
        IdentityContext,
        TenantContext,
        FeatureFlags,
        TeamReadShortcut,
        [RawAssumePermissions, { optional: true }]
    ]
});
