import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Container } from "@webiny/di";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import { ListTeamsUseCase } from "@webiny/api-core/features/security/teams/ListTeams/index.js";
import type { ListTeamsInput } from "@webiny/api-core/features/security/teams/shared/types.js";
import { TeamFactory } from "@webiny/api-core/features/security/teams/shared/abstractions.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { ModelAccessGuard } from "@webiny/api-headless-cms/features/contentModel/ModelAccessGuard/index.js";
import { ReviewTargetReadAccess } from "@webiny/workflows/api/features/review/ReviewTargetReadAccess/index.js";
import { RoutingEvaluatorService } from "@webiny/workflows/api/features/routing/RoutingEvaluatorService/index.js";
import { createContextHandler } from "~tests/api/__handler/context.js";
import { AUTHOR_NAMESPACE, createAuthorEntry } from "~tests/api/__helpers/entries.js";
import { ADMIN } from "~tests/api/__helpers/identities.js";
import { CMS_OWN_WRITER, CMS_READER } from "~tests/api/__helpers/permissions.js";
import {
    FakeFolderLevelPermissions,
    folderLevels,
    folderTeams
} from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import {
    FakeGetFlp,
    folderRecordReads,
    folderTeamLevels
} from "~tests/api/__helpers/FakeGetFlp.js";
import { FakeListUsers, type TestUser } from "~tests/api/__helpers/FakeListUsers.js";

const STEP_TEAM = "team-step";
const LEGAL_TEAM = "team-legal";
const OTHER_TEAM = "team-other";

/** Code-defined teams: their id is their slug. */
class TestTeamFactory implements TeamFactory.Interface {
    public async execute(): TeamFactory.Return {
        return [STEP_TEAM, LEGAL_TEAM, OTHER_TEAM].map(slug => {
            return { name: slug, slug, description: "Defined in code.", roles: [] };
        });
    }
}

/** The `id_in` of every team list, one entry per call. Clear it per test. */
const teamLists: string[][] = [];

class RecordingListTeamsImpl implements ListTeamsUseCase.Interface {
    public constructor(private decoratee: ListTeamsUseCase.Interface) {}

    public async execute(
        params?: ListTeamsInput
    ): ReturnType<ListTeamsUseCase.Interface["execute"]> {
        teamLists.push([...(params?.where?.id_in ?? [])]);
        return this.decoratee.execute(params);
    }
}

const RecordingListTeams = ListTeamsUseCase.createDecorator({
    decorator: RecordingListTeamsImpl,
    dependencies: []
});

/**
 * Members of the step team, all CMS readers. Even members are also in the legal team, which has
 * a `viewer` grant on the folder; odd members are in another team without a grant.
 */
const createMembers = (count: number): TestUser[] => {
    return Array.from({ length: count }, (_, index) => {
        const extraTeam = index % 2 === 0 ? LEGAL_TEAM : OTHER_TEAM;
        return {
            identity: { id: `member-${index}`, type: "admin", displayName: `Member ${index}` },
            teams: [STEP_TEAM, extraTeam]
        };
    });
};

const createAdminContext = async (members: TestUser[]) => {
    const permissionsByIdentity: Record<string, SecurityPermission[]> = {};
    for (const member of members) {
        permissionsByIdentity[member.identity.id] = CMS_READER;
    }
    const registerFakes = (container: Container) => {
        container.register(FakeFolderLevelPermissions);
        container.register(FakeGetFlp);
        container.registerInstance(TeamFactory, new TestTeamFactory());
        container.registerInstance(ListUsersUseCase, new FakeListUsers(members));
        container.registerDecorator(RecordingListTeams);
    };
    const { context } = createContextHandler({
        legacyPlugins: [registerFakes],
        permissionsByIdentity
    });
    return context();
};

const listReadableMembers = async (memberCount: number): Promise<string[]> => {
    const context = await createAdminContext(createMembers(memberCount));
    const entry = await createAuthorEntry(context, { name: "Ann", folderId: "folder-1" });
    // The folder grants only the legal team; no user has a permission of their own.
    folderTeamLevels.set("folder-1", new Map([[LEGAL_TEAM, "viewer"]]));
    teamLists.length = 0;
    folderRecordReads.count = 0;

    const members = await context.container.resolve(RoutingEvaluatorService).listMembers({
        teamIds: [STEP_TEAM],
        requesterId: ADMIN.id,
        model: AUTHOR_NAMESPACE,
        read: { type: "target", targetId: entry.entryId, targetRevisionId: entry.id },
        now: new Date()
    });
    expect(members.isOk()).toBe(true);
    return members.value.filter(member => member.canRead).map(member => member.id);
};

describe("CMS candidate read checks with teams on (Q79)", () => {
    beforeEach(() => {
        folderTeams.enabled = true;
        teamLists.length = 0;
        folderRecordReads.count = 0;
    });

    afterEach(() => {
        folderTeams.enabled = false;
        folderLevels.clear();
        folderTeamLevels.clear();
    });

    it("lets a candidate read the folder through a team grant and denies one without it", async () => {
        const readable = await listReadableMembers(4);

        // Members 0 and 2 are in the legal team; members 1 and 3 only in teams without a grant.
        expect(readable).toEqual(["member-0", "member-2"]);
    });

    it("loads the candidates' teams with one team list, whatever the number of candidates", async () => {
        const few = await listReadableMembers(2);
        const fewLists = teamLists.map(ids => [...ids].sort());
        const fewRecordReads = folderRecordReads.count;

        const many = await listReadableMembers(10);

        expect(few).toEqual(["member-0"]);
        expect(many).toEqual(["member-0", "member-2", "member-4", "member-6", "member-8"]);
        expect(fewLists).toEqual([[LEGAL_TEAM, OTHER_TEAM, STEP_TEAM]]);
        expect(teamLists.map(ids => [...ids].sort())).toEqual([
            [LEGAL_TEAM, OTHER_TEAM, STEP_TEAM]
        ]);
        expect(fewRecordReads).toBe(1);
        expect(folderRecordReads.count).toBe(1);
    });
});

const TEAM_ID = STEP_TEAM;

const teamMembers = (ids: string[], teams: string[] = [TEAM_ID]): TestUser[] => {
    return ids.map(id => {
        return { identity: { id, type: "admin", displayName: id }, teams };
    });
};

interface TeamCheckParams {
    members: TestUser[];
    teamPermissions: SecurityPermission[];
    ownPermissions?: Record<string, SecurityPermission[]>;
    setup?: (container: Container) => void;
    withoutFlp?: boolean;
}

/**
 * Members of the step team with no permissions of their own, unless `ownPermissions` gives them
 * some. A member is readable through the team's own grant (`permissionsByTeam`) or not at all.
 */
const filterReadableThroughTeam = async (params: TeamCheckParams): Promise<string[]> => {
    const registerFakes = (container: Container) => {
        if (!params.withoutFlp) {
            container.register(FakeFolderLevelPermissions);
            container.register(FakeGetFlp);
        }
        container.registerInstance(TeamFactory, new TestTeamFactory());
        container.registerInstance(ListUsersUseCase, new FakeListUsers(params.members));
        params.setup?.(container);
    };
    const { context } = createContextHandler({
        legacyPlugins: [registerFakes],
        permissionsByIdentity: params.ownPermissions ?? {},
        permissionsByTeam: { [TEAM_ID]: params.teamPermissions }
    });
    const cmsContext = await context();
    const entry = await createAuthorEntry(cmsContext, { name: "Ann", folderId: "folder-1" });
    const adapters = cmsContext.container.resolveAll(ReviewTargetReadAccess);
    const adapter = adapters.find(candidate => candidate.canHandle(AUTHOR_NAMESPACE));
    const readable = await adapter!.filterReadableUsers({
        model: AUTHOR_NAMESPACE,
        read: { type: "target", targetId: entry.entryId, targetRevisionId: entry.id },
        users: params.members.map(member => {
            return {
                id: member.identity.id,
                displayName: member.identity.displayName,
                teams: member.teams
            };
        })
    });
    return readable;
};

class AuthorModelGuardImpl implements ModelAccessGuard.Interface {
    public canHandle(): boolean {
        return true;
    }

    public async canAccess(): Promise<boolean> {
        return true;
    }
}

const AuthorModelGuard = ModelAccessGuard.createImplementation({
    implementation: AuthorModelGuardImpl,
    dependencies: []
});

describe("CMS candidate team-level read check (P14)", () => {
    beforeEach(() => {
        folderTeams.enabled = true;
        folderTeamLevels.set("folder-1", new Map([[STEP_TEAM, "viewer"]]));
    });

    afterEach(() => {
        folderTeams.enabled = false;
        folderLevels.clear();
        folderTeamLevels.clear();
    });

    it("reads members without a permission of their own through the team's grant", async () => {
        const readable = await filterReadableThroughTeam({
            members: teamMembers(["m-0", "m-1", "m-2"]),
            teamPermissions: CMS_READER
        });

        expect(readable).toEqual(["m-0", "m-1", "m-2"]);
    });

    it("checks a member with a no-access of their own on the folder as themselves", async () => {
        folderLevels.set("folder-1", new Map([["m-1", "no-access"]]));

        const readable = await filterReadableThroughTeam({
            members: teamMembers(["m-0", "m-1", "m-2"]),
            teamPermissions: CMS_READER,
            ownPermissions: { "m-1": CMS_READER }
        });

        expect(readable).toEqual(["m-0", "m-2"]);
    });

    it("checks a member whose other team has a no-access on the folder as themselves", async () => {
        folderTeamLevels.set(
            "folder-1",
            new Map([
                [STEP_TEAM, "viewer"],
                [OTHER_TEAM, "no-access"]
            ])
        );
        const members = [
            ...teamMembers(["m-0", "m-1"]),
            ...teamMembers(["m-2"], [STEP_TEAM, OTHER_TEAM])
        ];

        const readable = await filterReadableThroughTeam({
            members,
            teamPermissions: CMS_READER,
            ownPermissions: { "m-2": CMS_READER }
        });

        expect(readable).toEqual(["m-0", "m-1"]);
    });

    it("falls back to each member when the team's role is own-only, keeping the author", async () => {
        // The entry is created by the request identity, who is also a member.
        const readable = await filterReadableThroughTeam({
            members: teamMembers([ADMIN.id, "m-1", "m-2"]),
            teamPermissions: CMS_OWN_WRITER,
            ownPermissions: { [ADMIN.id]: CMS_OWN_WRITER, "m-1": CMS_READER }
        });

        expect(readable).toEqual([ADMIN.id, "m-1"]);
    });

    it("reads through the team when folder permissions are not in use", async () => {
        const readable = await filterReadableThroughTeam({
            members: teamMembers(["m-0", "m-1"]),
            teamPermissions: CMS_READER,
            withoutFlp: true
        });

        expect(readable).toEqual(["m-0", "m-1"]);
    });

    it("checks every member as themselves when a model access guard handles the model", async () => {
        const readable = await filterReadableThroughTeam({
            members: teamMembers(["m-0", "m-1"]),
            teamPermissions: CMS_READER,
            ownPermissions: { "m-1": CMS_READER },
            setup: container => container.register(AuthorModelGuard)
        });

        expect(readable).toEqual(["m-1"]);
    });
});
