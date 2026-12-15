import type { CmsTestHandlerParams } from "@webiny/api-headless-cms-testing";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import { ListUserTeamsUseCase } from "@webiny/api-core/features/users/ListUserTeams/index.js";
import { ListTeamsUseCase } from "@webiny/api-core/features/security/teams/ListTeams/index.js";
import { FakeListTeams } from "./FakeListTeams.js";
import { GetWorkflowSettingsUseCase } from "~/api/features/settings/GetWorkflowSettings/index.js";
import { createContextHandler } from "./handler.js";
import { FakeListUsers } from "./FakeListUsers.js";
import { type FakeUser } from "./FakeListUsers.js";
import { createTeam } from "./FakeListUserTeams.js";
import { FakeListUserTeams } from "./FakeListUserTeams.js";
import { FakeWorkflowSettings } from "./FakeWorkflowSettings.js";
import { FakeReviewTargetReadAccess } from "./FakeReviewTargetReadAccess.js";
import { readableTeams } from "./FakeReviewTargetReadAccess.js";
import { currentIdentityRead } from "./FakeReviewTargetReadAccess.js";
import { readableUsers } from "./FakeReviewTargetReadAccess.js";
import { readAccessCalls } from "./FakeReviewTargetReadAccess.js";
import { readChecks } from "./FakeReviewTargetReadAccess.js";
import { throwingReadChecks } from "./FakeReviewTargetReadAccess.js";
import { FakeReviewTargetFolderChain } from "./FakeReviewTargetFolderChain.js";
import { folderChainCalls } from "./FakeReviewTargetFolderChain.js";
import { folderChainFaults } from "./FakeReviewTargetFolderChain.js";
import { folderChains } from "./FakeReviewTargetFolderChain.js";
import { OTHER_TEAM_ID } from "./fixtures.js";
import { requester } from "./fixtures.js";
import { REVIEW_TEAM_ID } from "./fixtures.js";

export const LEGAL_TEAM_ID = "team-legal";

export const ROUTING_USERS: FakeUser[] = [
    { id: "user-anna", displayName: "Anna", teams: [REVIEW_TEAM_ID] },
    { id: "user-bob", displayName: "Bob", teams: [REVIEW_TEAM_ID] },
    { id: "user-cara", displayName: "Cara", teams: [REVIEW_TEAM_ID, LEGAL_TEAM_ID] },
    { id: "user-dan", displayName: "Dan", teams: [OTHER_TEAM_ID] },
    { id: requester.id, displayName: requester.displayName, teams: [REVIEW_TEAM_ID] }
];

export const resetRoutingFakes = (): void => {
    readableUsers.clear();
    currentIdentityRead.outcome = "allow";
    readableTeams.clear();
    readAccessCalls.length = 0;
    readChecks.length = 0;
    throwingReadChecks.clear();
    folderChains.clear();
    folderChainCalls.length = 0;
    folderChainFaults.throwNext = false;
};

export const createRoutingContext = async (params: CmsTestHandlerParams = {}) => {
    const users = new FakeListUsers(ROUTING_USERS);
    const teams = new FakeListUserTeams(new Map([[requester.id, [createTeam(OTHER_TEAM_ID)]]]));
    const settings = new FakeWorkflowSettings();
    const { context } = await createContextHandler({
        ...params,
        setup: async container => {
            container.registerInstance(ListUsersUseCase, users);
            container.registerInstance(ListUserTeamsUseCase, teams);
            container.registerInstance(
                ListTeamsUseCase,
                new FakeListTeams([
                    { id: REVIEW_TEAM_ID, name: "Reviewers" },
                    { id: OTHER_TEAM_ID, name: "Other" },
                    { id: LEGAL_TEAM_ID, name: "Legal" }
                ])
            );
            container.registerInstance(GetWorkflowSettingsUseCase, settings);
            container.register(FakeReviewTargetReadAccess);
            container.register(FakeReviewTargetFolderChain);
            await params.setup?.(container);
        }
    });
    users.watch(context.container.resolve(IdentityContext));
    return { context, users, teams, settings };
};
