import { RoutingMembersQuery } from "~/api/domain/routing/RoutingMembersQuery.js";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { MAX_USER_LIST_LIMIT } from "~/api/constants.js";
import type { RoutingDependencyError } from "~/api/domain/routing/errors.js";
import type { RoutingMember } from "~/api/domain/routing/types.js";
import { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import { ReviewValidationError } from "~/api/domain/review/errors.js";
import { RoutingEvaluatorService } from "~/api/features/routing/RoutingEvaluatorService/index.js";
import { NotificationRecipientService as Abstraction } from "./abstractions.js";

class NotificationRecipientServiceImpl implements Abstraction.Interface {
    public constructor(
        private routing: RoutingEvaluatorService.Interface,
        private identityContext: IdentityContext.Interface,
        private listUsersUseCase: ListUsersUseCase.Interface
    ) {}

    public async listPool(params: Abstraction.PoolParams): Abstraction.PoolReturn {
        const { review, stepId, now } = params;
        const step = review.steps.find(item => item.id === stepId);
        if (!step) {
            return Result.fail(
                new ReviewValidationError(`Step "${stepId}" does not exist in this review.`)
            );
        }

        const membersParams = RoutingMembersQuery.forStep({ review, step, now });

        let listed: Result<RoutingMember[], RoutingDependencyError>;
        try {
            listed = await this.routing.listMembers(membersParams);
        } catch (error) {
            return Result.fail(new WorkflowPersistenceError(error));
        }
        if (listed.isFail()) {
            return Result.fail(new WorkflowPersistenceError(listed.error));
        }

        const pool: Abstraction.PoolRecipient[] = [];
        for (const member of listed.value) {
            if (!member.exclusion && member.canRead) {
                const teamIds = membersParams.teamIds.filter(teamId =>
                    member.teamIds.includes(teamId)
                );
                pool.push({
                    id: member.id,
                    displayName: member.displayName,
                    teamIds: [...new Set(teamIds)]
                });
            }
        }
        return Result.ok(pool);
    }

    public async listUsers(ids: string[]): Abstraction.UsersReturn {
        const unique = [...new Set(ids.filter(id => typeof id === "string" && id.trim() !== ""))];
        if (unique.length === 0) {
            return Result.ok([]);
        }

        const users: Abstraction.User[] = [];
        for (let start = 0; start < unique.length; start += MAX_USER_LIST_LIMIT) {
            const chunk = unique.slice(start, start + MAX_USER_LIST_LIMIT);

            let listed: Result<AdminUser[], ListUsersUseCase.Error>;
            try {
                // oxlint-disable-next-line no-await-in-loop -- one query per chunk of user ids.
                listed = await this.identityContext.withoutAuthorization(() => {
                    return this.listUsersUseCase.execute({ where: { id_in: chunk } });
                });
            } catch (error) {
                return Result.fail(new WorkflowPersistenceError(error));
            }
            if (listed.isFail()) {
                return Result.fail(new WorkflowPersistenceError(listed.error));
            }
            for (const user of listed.value) {
                users.push({
                    id: user.id,
                    email: user.email,
                    displayName: user.displayName,
                    teams: user.teams ?? []
                });
            }
        }
        return Result.ok(users);
    }
}

export const NotificationRecipientService = Abstraction.createImplementation({
    implementation: NotificationRecipientServiceImpl,
    dependencies: [RoutingEvaluatorService, IdentityContext, ListUsersUseCase]
});
