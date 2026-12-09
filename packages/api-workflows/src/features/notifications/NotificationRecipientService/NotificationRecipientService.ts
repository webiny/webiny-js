import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { MAX_USER_LIST_LIMIT } from "~/constants.js";
import type { RoutingDependencyError } from "~/domain/routing/errors.js";
import type { RoutingMember } from "~/domain/routing/types.js";
import { toStepMembersParams } from "~/domain/routing/toStepMembersParams.js";
import { WorkflowPersistenceError } from "~/domain/workflow/errors.js";
import { ReviewValidationError } from "~/domain/review/errors.js";
import { RoutingEvaluatorService } from "~/features/routing/RoutingEvaluatorService/index.js";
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

        // The same params `ListStepCandidatesUseCase` builds for a review's step (R120).
        const membersParams = toStepMembersParams({ review, step, now });

        // `listMembers` returns every member except the requester, with `exclusion` and
        // `canRead`, and filters nothing (R194). Its user lookup and its read checks (as the
        // request identity) are its own business: nothing is wrapped here.
        let listed: Result<RoutingMember[], RoutingDependencyError>;
        try {
            listed = await this.routing.listMembers(membersParams);
        } catch (error) {
            return Result.fail(
                new WorkflowPersistenceError(
                    error instanceof Error ? error : new Error(String(error))
                )
            );
        }
        if (listed.isFail()) {
            return Result.fail(new WorkflowPersistenceError(listed.error));
        }

        // The member's teams that are the step's candidates, in the step's order: the pool
        // message names them.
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

            // `ListUsersUseCase` needs `adminUsers.user`: a lookup of the people to tell, not an
            // access decision. Only this call runs without authorization.
            let listed: Result<AdminUser[], ListUsersUseCase.Error>;
            try {
                // oxlint-disable-next-line no-await-in-loop -- one query per chunk of user ids.
                listed = await this.identityContext.withoutAuthorization(() => {
                    return this.listUsersUseCase.execute({ where: { id_in: chunk } });
                });
            } catch (error) {
                return Result.fail(
                    new WorkflowPersistenceError(
                        error instanceof Error ? error : new Error(String(error))
                    )
                );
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
