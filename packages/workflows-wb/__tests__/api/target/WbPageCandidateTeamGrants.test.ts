import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import { ListTeamsUseCase } from "@webiny/api-core/features/security/teams/ListTeams/index.js";
import type { ListTeamsInput } from "@webiny/api-core/features/security/teams/shared/types.js";
import { TeamFactory } from "@webiny/api-core/features/security/teams/shared/abstractions.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { ReviewTargetReadAccess } from "@webiny/workflows/api/features/review/ReviewTargetReadAccess/index.js";
import { RoutingEvaluatorService } from "@webiny/workflows/api/features/routing/RoutingEvaluatorService/index.js";
import { createUserContext } from "~tests/api/__helpers/userContext.js";
import { createPage } from "~tests/api/__helpers/pages.js";
import { ADMIN } from "~tests/api/__helpers/identities.js";
import { WB_OWN_WRITER } from "~tests/api/__helpers/identities.js";
import { WB_READER } from "~tests/api/__helpers/identities.js";
import { folderLevels } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { folderTeams } from "~tests/api/__helpers/FakeFolderLevelPermissions.js";
import { folderRecordReads } from "~tests/api/__helpers/FakeGetFlp.js";
import { folderTeamLevels } from "~tests/api/__helpers/FakeGetFlp.js";
import { FakeListUsers } from "~tests/api/__helpers/FakeListUsers.js";
import { type TestUser } from "~tests/api/__helpers/FakeListUsers.js";

const STEP_TEAM = "team-step";
const LEGAL_TEAM = "team-legal";
const OTHER_TEAM = "team-other";

class TestTeamFactory implements TeamFactory.Interface {
    public async execute(): TeamFactory.Return {
        return [STEP_TEAM, LEGAL_TEAM, OTHER_TEAM].map(slug => {
            return { name: slug, slug, description: "Defined in code.", roles: [] };
        });
    }
}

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

const createMembers = (count: number): TestUser[] => {
    return Array.from({ length: count }, (_, index) => {
        const extraTeam = index % 2 === 0 ? LEGAL_TEAM : OTHER_TEAM;
        return {
            identity: { id: `member-${index}`, type: "admin", displayName: `Member ${index}` },
            teams: [STEP_TEAM, extraTeam]
        };
    });
};

const listReadableMembers = async (memberCount: number): Promise<string[]> => {
    const members = createMembers(memberCount);
    const permissionsByIdentity: Record<string, SecurityPermission[]> = {};
    for (const member of members) {
        permissionsByIdentity[member.identity.id] = WB_READER;
    }
    const context = await createUserContext({
        permissionsByIdentity,
        legacyPlugins: [
            (container: Container) => {
                container.registerInstance(TeamFactory, new TestTeamFactory());
                container.registerInstance(ListUsersUseCase, new FakeListUsers(members));
                container.registerDecorator(RecordingListTeams);
            }
        ]
    });
    const page = await createPage(context, { title: "Page A", folderId: "folder-1" });
    folderTeamLevels.set("folder-1", new Map([[LEGAL_TEAM, "viewer"]]));
    teamLists.length = 0;
    folderRecordReads.count = 0;

    const listed = await context.container.resolve(RoutingEvaluatorService).listMembers({
        teamIds: [STEP_TEAM],
        requesterId: ADMIN.id,
        model: "wb.page",
        read: { type: "target", targetId: page.entryId, targetRevisionId: page.id },
        now: new Date()
    });
    expect(listed.isOk()).toBe(true);
    return listed.value.filter(member => member.canRead).map(member => member.id);
};

describe("WB candidate read checks with teams on", () => {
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

interface TeamCheckParams {
    members: TestUser[];
    teamPermissions: SecurityPermission[];
    ownPermissions?: Record<string, SecurityPermission[]>;
}

const teamMembers = (ids: string[], teams: string[] = [STEP_TEAM]): TestUser[] => {
    return ids.map(id => {
        return { identity: { id, type: "admin", displayName: id }, teams };
    });
};

const filterReadableThroughTeam = async (params: TeamCheckParams): Promise<string[]> => {
    const context = await createUserContext({
        permissionsByIdentity: params.ownPermissions ?? {},
        permissionsByTeam: { [STEP_TEAM]: params.teamPermissions },
        legacyPlugins: [
            (container: Container) => {
                container.registerInstance(TeamFactory, new TestTeamFactory());
                container.registerInstance(ListUsersUseCase, new FakeListUsers(params.members));
            }
        ]
    });
    const page = await createPage(context, { title: "Page A", folderId: "folder-1" });
    const adapters = context.container.resolveAll(ReviewTargetReadAccess);
    const adapter = adapters.find(candidate => candidate.canHandle("wb.page"));
    return adapter!.filterReadableUsers({
        model: "wb.page",
        read: { type: "target", targetId: page.entryId, targetRevisionId: page.id },
        users: params.members.map(member => {
            return {
                id: member.identity.id,
                displayName: member.identity.displayName,
                teams: member.teams
            };
        })
    });
};

describe("WB candidate team-level read check (P14)", () => {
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
            teamPermissions: WB_READER
        });

        expect(readable).toEqual(["m-0", "m-1", "m-2"]);
    });

    it("checks a member with a no-access of their own on the folder as themselves", async () => {
        folderLevels.set("folder-1", new Map([["m-1", "no-access"]]));

        const readable = await filterReadableThroughTeam({
            members: teamMembers(["m-0", "m-1", "m-2"]),
            teamPermissions: WB_READER,
            ownPermissions: { "m-1": WB_READER }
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
            teamPermissions: WB_READER,
            ownPermissions: { "m-2": WB_READER }
        });

        expect(readable).toEqual(["m-0", "m-1"]);
    });

    it("falls back to each member when the team's role is own-only, keeping the author", async () => {
        const readable = await filterReadableThroughTeam({
            members: teamMembers([ADMIN.id, "m-1", "m-2"]),
            teamPermissions: WB_OWN_WRITER,
            ownPermissions: { [ADMIN.id]: WB_OWN_WRITER, "m-1": WB_READER }
        });

        expect(readable).toEqual([ADMIN.id, "m-1"]);
    });
});
