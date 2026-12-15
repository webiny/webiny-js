import { describe, expect, it } from "vitest";
import {
    IdentityContext,
    TeamIdentity
} from "@webiny/api-core/features/security/IdentityContext/index.js";
import { RawAssumePermissions } from "@webiny/api-core/features/requestContext/index.js";
import type { Identity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Result } from "@webiny/feature/api";
import { GetUserUseCase } from "@webiny/api-core/features/users/GetUser/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { CandidateReadAccess } from "~/api/features/identity/CandidateReadAccess/index.js";
import type { FolderReadRule } from "~/api/features/identity/FolderReadRule.js";
import { TeamReadShortcut } from "~/api/features/identity/TeamReadShortcut/index.js";
import { setTeamsFlag } from "~tests/api/__helpers/teamsFlag.js";
import { WorkflowsPermissions } from "~/api/features/permissions/WorkflowsPermissions/index.js";

/** The default identity of `createCmsTestHandler`. */
const DEFAULT_USER_ID = "id-12345678";

const REASSIGNER = { id: "user-reassigner", displayName: "Reassigner" };
const PLAIN = { id: "user-plain", displayName: "Plain" };

/** Counts user reads: the candidate is the user the caller listed, so none is read. */
class CountingGetUser implements GetUserUseCase.Interface {
    public calls = 0;

    public async execute(): Promise<Result<AdminUser, GetUserUseCase.Error>> {
        this.calls++;
        throw new Error("No user is read for a candidate.");
    }
}

const createCandidateContext = async () => {
    const getUser = new CountingGetUser();
    const { context } = await createContextHandler({
        // The request identity is an editor, so "no permissions" below cannot be inherited (R70).
        permissions: [{ name: "workflows", editor: true }],
        permissionsByIdentity: {
            "user-reassigner": [{ name: "workflows", reassign: true }]
        },
        setup: container => {
            container.registerInstance(GetUserUseCase, getUser);
        }
    });
    return {
        candidates: context.container.resolve(CandidateReadAccess),
        permissions: context.container.resolve(WorkflowsPermissions),
        identityContext: context.container.resolve(IdentityContext),
        getUser
    };
};

describe("CandidateReadAccess", () => {
    it("answers the check as the given admin user", async () => {
        const { candidates, permissions, identityContext } = await createCandidateContext();
        let inside: Identity | null = null;

        const readable = await candidates.filterReadable({
            users: [REASSIGNER],
            check: async () => {
                inside = identityContext.getIdentity();
                return permissions.canReassign();
            }
        });

        expect(readable).toEqual([REASSIGNER.id]);
        expect(inside).toMatchObject({ id: "user-reassigner", type: "admin" });
    });

    it("restores the request identity and its permissions afterwards", async () => {
        const { candidates, permissions, identityContext } = await createCandidateContext();

        await candidates.filterReadable({
            users: [REASSIGNER],
            check: () => permissions.canReassign()
        });

        expect(identityContext.getIdentity().id).toBe(DEFAULT_USER_ID);
        expect(await permissions.canEdit()).toBe(true);
        expect(await permissions.canReassign()).toBe(false);
    });

    it("grants nothing to an admin user without permissions (R70)", async () => {
        const { candidates, permissions } = await createCandidateContext();

        const readable = await candidates.filterReadable({
            users: [PLAIN],
            check: () => permissions.canEdit()
        });

        expect(readable).toEqual([]);
    });

    it("reads no user: the caller passes the user it listed (R68)", async () => {
        const { candidates, permissions, getUser } = await createCandidateContext();

        await candidates.filterReadable({
            users: [REASSIGNER],
            check: () => permissions.canReassign()
        });
        await candidates.filterReadable({ users: [PLAIN], check: () => permissions.canEdit() });

        expect(getUser.calls).toBe(0);
    });

    it("checks the user's real permissions inside withoutAuthorization (R67)", async () => {
        const { candidates, permissions, identityContext } = await createCandidateContext();

        const result = await identityContext.withoutAuthorization(() => {
            return candidates.filterReadable({
                users: [PLAIN],
                check: () => permissions.canEdit()
            });
        });

        expect(result).toEqual([]);
    });

    it("fails closed when the check throws", async () => {
        const { candidates } = await createCandidateContext();

        const result = await candidates.filterReadable({
            users: [REASSIGNER],
            check: async () => {
                throw new Error("Storage is down.");
            }
        });

        expect(result).toEqual([]);
    });

    it("reuses one identity per user within the request (R69)", async () => {
        const { candidates, identityContext } = await createCandidateContext();
        const seen: Identity[] = [];

        for (let i = 0; i < 2; i++) {
            await candidates.filterReadable({
                users: [REASSIGNER],
                check: async () => {
                    seen.push(identityContext.getIdentity());
                    return true;
                }
            });
        }

        expect(seen[0]).toBe(seen[1]);
    });

    it("checks in batches of ten, keeps the user order and never has more than ten in flight", async () => {
        const { candidates, identityContext } = await createCandidateContext();
        const users = Array.from({ length: 25 }, (_, index) => {
            return { id: `user-${index}`, displayName: `User ${index}` };
        });
        let inFlight = 0;
        let maxInFlight = 0;

        const readable = await candidates.filterReadable({
            users,
            check: async () => {
                inFlight++;
                maxInFlight = Math.max(maxInFlight, inFlight);
                await new Promise(resolve => setTimeout(resolve, 5));
                const index = Number(identityContext.getIdentity().id.replace("user-", ""));
                inFlight--;
                return index % 2 === 0;
            }
        });

        expect(readable).toEqual(users.filter((_, index) => index % 2 === 0).map(user => user.id));
        expect(maxInFlight).toBeLessThanOrEqual(10);
        expect(maxInFlight).toBeGreaterThan(1);
    });

    it("runs one check when the first user is readable and the limit is one", async () => {
        const { candidates } = await createCandidateContext();
        let calls = 0;

        const readable = await candidates.filterReadable({
            users: [REASSIGNER, PLAIN],
            limit: 1,
            check: async () => {
                calls++;
                return true;
            }
        });

        expect(readable).toEqual([REASSIGNER.id]);
        expect(calls).toBe(1);
    });
});

const EDITOR = [{ name: "workflows", editor: true }];

interface TeamContextOptions {
    teamsEnabled?: boolean;
    previewing?: boolean;
    shortcut?: boolean;
    passingTeams?: string[];
}

const createTeamContext = async (options: TeamContextOptions = {}) => {
    const permissionsByTeam: Record<string, typeof EDITOR> = {};
    for (const teamId of options.passingTeams ?? ["team-a"]) {
        permissionsByTeam[teamId] = EDITOR;
    }
    const { context } = await createContextHandler({
        permissions: EDITOR,
        permissionsByTeam,
        setup: container => {
            setTeamsFlag(container, options.teamsEnabled ?? true);
            if (options.previewing) {
                container.registerInstance(RawAssumePermissions, {
                    get: () => ({ type: "role", id: "other" }),
                    set: () => undefined
                });
            }
            if (options.shortcut === false) {
                container.registerInstance(TeamReadShortcut, { isEnabled: () => false });
            }
        }
    });
    const identityContext = context.container.resolve(IdentityContext);
    const permissions = context.container.resolve(WorkflowsPermissions);
    const calls = { team: 0, user: 0, userIds: [] as string[] };
    const check = async () => {
        const identity = identityContext.getIdentity();
        if (identity instanceof TeamIdentity) {
            calls.team++;
        } else {
            calls.user++;
            calls.userIds.push(identity.id);
        }
        return permissions.canEdit();
    };
    return { candidates: context.container.resolve(CandidateReadAccess), calls, check };
};

const members = (count: number, teams: string[] = ["team-a"]) => {
    return Array.from({ length: count }, (_, index) => {
        return { id: `u-${index}`, displayName: `U ${index}`, teams };
    });
};

describe("CandidateReadAccess team shortcut (P14)", () => {
    it("checks a passing team once and no member", async () => {
        const { candidates, calls, check } = await createTeamContext();
        const users = members(20);

        const readable = await candidates.filterReadable({ users, check, teamCheck: true });

        expect(readable).toEqual(users.map(user => user.id));
        expect(calls.team).toBe(1);
        expect(calls.user).toBe(0);
    });

    it("checks the team once and then every member when the team does not pass", async () => {
        const { candidates, calls, check } = await createTeamContext({ passingTeams: [] });

        const readable = await candidates.filterReadable({
            users: members(20),
            check,
            teamCheck: true
        });

        expect(readable).toEqual([]);
        expect(calls.team).toBe(1);
        expect(calls.user).toBe(20);
    });

    it("checks a member whose folder permissions deny them as themselves", async () => {
        const { candidates, calls, check } = await createTeamContext();
        const folderRule: FolderReadRule = {
            canReadFolder: async () => true,
            deniesIndividually: async user => user.id === "u-3"
        };

        const readable = await candidates.filterReadable({
            users: members(6),
            check,
            teamCheck: true,
            folderRule
        });

        expect(readable).toEqual(["u-0", "u-1", "u-2", "u-4", "u-5"]);
        expect(calls.team).toBe(1);
        expect(calls.userIds).toEqual(["u-3"]);
    });

    it("treats a failing folder rule as a denial", async () => {
        const { candidates, calls, check } = await createTeamContext();
        const folderRule: FolderReadRule = {
            canReadFolder: async () => true,
            deniesIndividually: async () => {
                throw new Error("Storage is down.");
            }
        };

        const readable = await candidates.filterReadable({
            users: members(2),
            check,
            teamCheck: true,
            folderRule
        });

        expect(readable).toEqual([]);
        expect(calls.user).toBe(2);
    });

    it("runs no team check with a limit", async () => {
        const { candidates, calls, check } = await createTeamContext();

        const readable = await candidates.filterReadable({
            users: members(5),
            check,
            limit: 1,
            teamCheck: true
        });

        expect(readable).toEqual([]);
        expect(calls.team).toBe(0);
        expect(calls.user).toBe(5);
    });

    it("runs no team check unless the caller allows it", async () => {
        const { candidates, calls, check } = await createTeamContext();

        await candidates.filterReadable({ users: members(3), check });
        await candidates.filterReadable({ users: members(3), check, teamCheck: false });

        expect(calls.team).toBe(0);
    });

    it("reads a member of two teams when one of them passes", async () => {
        const { candidates, calls, check } = await createTeamContext();
        const users = [
            { id: "u-0", displayName: "U 0", teams: ["team-b", "team-a"] },
            { id: "u-1", displayName: "U 1", teams: ["team-b", "team-a"] },
            { id: "u-2", displayName: "U 2", teams: ["team-b"] }
        ];

        const readable = await candidates.filterReadable({ users, check, teamCheck: true });

        expect(readable).toEqual(["u-0", "u-1"]);
        expect(calls.team).toBe(2);
        expect(calls.userIds).toEqual(["u-2"]);
    });

    it("keeps the order of the users across team and user checks", async () => {
        const { candidates, check } = await createTeamContext();
        const users = [
            { id: "u-0", displayName: "U 0", teams: [] },
            { id: "u-1", displayName: "U 1", teams: ["team-a"] },
            { id: "u-2", displayName: "U 2", teams: ["team-a"] },
            { id: "u-3", displayName: "U 3" }
        ];

        const readable = await candidates.filterReadable({ users, check, teamCheck: true });

        expect(readable).toEqual(["u-1", "u-2"]);
    });

    it("does not check a team with one user", async () => {
        const { candidates, calls, check } = await createTeamContext();

        await candidates.filterReadable({ users: members(1), check, teamCheck: true });

        expect(calls.team).toBe(0);
        expect(calls.user).toBe(1);
    });

    it("runs no team check while another role or team is previewed", async () => {
        const { candidates, calls, check } = await createTeamContext({ previewing: true });

        const readable = await candidates.filterReadable({
            users: members(3),
            check,
            teamCheck: true
        });

        expect(readable).toEqual([]);
        expect(calls.team).toBe(0);
    });

    it("runs no team check with the teams flag off", async () => {
        const { candidates, calls, check } = await createTeamContext({ teamsEnabled: false });

        await candidates.filterReadable({ users: members(3), check, teamCheck: true });

        expect(calls.team).toBe(0);
    });

    it("runs no team check when a project turns the shortcut off", async () => {
        const { candidates, calls, check } = await createTeamContext({ shortcut: false });

        await candidates.filterReadable({ users: members(3), check, teamCheck: true });

        expect(calls.team).toBe(0);
    });

    it("still checks a user whose id equals a team's key as a user", async () => {
        const { candidates, calls, check } = await createTeamContext();
        const users = [...members(2), { id: "team-a", displayName: "Named like a team" }];

        const readable = await candidates.filterReadable({ users, check, teamCheck: true });

        expect(readable).toEqual(["u-0", "u-1"]);
        expect(calls.userIds).toEqual(["team-a"]);
    });

    it("checks teams in batches of ten", async () => {
        const teamIds = Array.from({ length: 25 }, (_, index) => `team-${index}`);
        const { candidates, calls, check } = await createTeamContext({ passingTeams: teamIds });
        const users = teamIds.flatMap(teamId => {
            return [
                { id: `${teamId}-x`, displayName: "X", teams: [teamId] },
                { id: `${teamId}-y`, displayName: "Y", teams: [teamId] }
            ];
        });
        let inFlight = 0;
        let maxInFlight = 0;

        const readable = await candidates.filterReadable({
            users,
            teamCheck: true,
            check: async () => {
                inFlight++;
                maxInFlight = Math.max(maxInFlight, inFlight);
                await new Promise(resolve => setTimeout(resolve, 5));
                inFlight--;
                return check();
            }
        });

        expect(readable).toHaveLength(50);
        expect(calls.team).toBe(25);
        expect(maxInFlight).toBeLessThanOrEqual(10);
    });
});
