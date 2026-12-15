import { Result } from "@webiny/feature/api";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import type { ListUsersInput } from "@webiny/api-core/features/users/shared/types.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { DEFAULT_USER_LIST_LIMIT } from "~/api/constants.js";
import { MAX_USER_LIST_LIMIT } from "~/api/constants.js";
import { TEAMS_FEATURE_FLAG } from "~/api/constants.js";
import type { WorkflowListedUser } from "~/api/domain/config/types.js";
import { WorkflowLookupError } from "~/api/domain/workflow/errors.js";
import { WorkflowValidationError } from "~/api/domain/workflow/errors.js";
import { WorkflowEditorAccess } from "~/api/features/permissions/WorkflowEditorAccess/index.js";
import { ListWorkflowUsersUseCase as UseCase } from "./abstractions.js";

const toListedUser = (user: AdminUser, teamsEnabled: boolean): WorkflowListedUser => {
    const teamIds = teamsEnabled ? [...(user.teams ?? [])] : [];
    return { id: user.id, displayName: user.displayName, teamIds };
};

class ListWorkflowUsersUseCaseImpl implements UseCase.Interface {
    constructor(
        private editorAccess: WorkflowEditorAccess.Interface,
        private featureFlags: FeatureFlags.Interface,
        private identityContext: IdentityContext.Interface,
        private listUsers: ListUsersUseCase.Interface
    ) {}

    async execute(input: UseCase.Input = {}): UseCase.Return {
        const access = await this.editorAccess.check("list users");
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const ids = input.ids ? [...new Set(input.ids)] : null;
        if (ids && ids.length === 0) {
            return Result.ok({ users: [], missingIds: [] });
        }
        if (ids && ids.length > MAX_USER_LIST_LIMIT) {
            return Result.fail(new WorkflowValidationError("Too many user ids."));
        }

        const teamsEnabled = this.featureFlags.get().isEnabled(TEAMS_FEATURE_FLAG);

        const teamIds = !ids && input.teamIds ? [...new Set(input.teamIds)] : null;
        if (teamIds && (!teamsEnabled || teamIds.length === 0)) {
            return Result.ok({ users: [], missingIds: [] });
        }

        const listInput: ListUsersInput = {};
        if (ids) {
            listInput.where = { id_in: ids };
        }
        if (teamIds) {
            listInput.where = { teams_in: teamIds };
        }

        let listed: Result<AdminUser[], ListUsersUseCase.Error>;
        try {
            listed = await this.identityContext.withoutAuthorization(() => {
                return this.listUsers.execute(listInput);
            });
        } catch (error) {
            return Result.fail(new WorkflowLookupError(error));
        }
        if (listed.isFail()) {
            return Result.fail(new WorkflowLookupError(listed.error));
        }

        if (ids) {
            const byId = new Map(listed.value.map(user => [user.id, user]));
            const users: WorkflowListedUser[] = [];
            const missingIds: string[] = [];
            for (const id of ids) {
                const user = byId.get(id);
                if (user) {
                    users.push(toListedUser(user, teamsEnabled));
                } else {
                    missingIds.push(id);
                }
            }
            return Result.ok({ users, missingIds });
        }

        let requestedLimit = DEFAULT_USER_LIST_LIMIT;
        if (typeof input.limit === "number" && Number.isFinite(input.limit)) {
            requestedLimit = Math.floor(input.limit);
        }
        const limit = Math.min(Math.max(requestedLimit, 1), MAX_USER_LIST_LIMIT);

        const term = input.search?.trim().toLowerCase() ?? "";
        const users = listed.value
            .filter(user => {
                if (!term) {
                    return true;
                }
                return (
                    user.displayName.toLowerCase().includes(term) ||
                    user.email.toLowerCase().includes(term)
                );
            })
            .sort((a, b) => {
                return a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id);
            })
            .slice(0, limit)
            .map(user => toListedUser(user, teamsEnabled));
        return Result.ok({ users, missingIds: [] });
    }
}

export const ListWorkflowUsersUseCase = UseCase.createImplementation({
    implementation: ListWorkflowUsersUseCaseImpl,
    dependencies: [WorkflowEditorAccess, FeatureFlags, IdentityContext, ListUsersUseCase]
});
