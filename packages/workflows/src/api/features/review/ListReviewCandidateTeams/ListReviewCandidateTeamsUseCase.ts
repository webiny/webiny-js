import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { Team } from "@webiny/api-core/types/security.js";
import { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";
import { ReviewTeamLoader } from "~/api/features/identity/ReviewTeamLoader/index.js";
import { ListReviewCandidateTeamsUseCase as ListReviewCandidateTeamsUseCaseAbstraction } from "./abstractions.js";
import type { ReviewCandidateTeam } from "./abstractions.js";

class ListReviewCandidateTeamsUseCaseImpl
    implements ListReviewCandidateTeamsUseCaseAbstraction.Interface
{
    constructor(
        private teamLoader: ReviewTeamLoader.Interface,
        private logger: Logger.Interface
    ) {}

    async execute(
        input: ListReviewCandidateTeamsUseCaseAbstraction.Input
    ): ListReviewCandidateTeamsUseCaseAbstraction.Return {
        const teamIds = [...new Set(input.teamIds)];
        if (teamIds.length === 0) {
            return Result.ok([]);
        }

        let loaded: Result<Team[], ReviewTeamLoader.Error>;
        try {
            loaded = await this.teamLoader.load(teamIds);
        } catch (error) {
            this.logger.error(
                { err: error, teamIds },
                "Could not look up the candidate teams of a review."
            );
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (loaded.isFail()) {
            this.logger.error(
                {
                    err: PersistenceError.sourceOf(loaded.error),
                    teamIds
                },
                "Could not look up the candidate teams of a review."
            );
            return Result.fail(new ReviewPersistenceError(loaded.error));
        }

        const teams: ReviewCandidateTeam[] = loaded.value.map(team => {
            return { id: team.id, name: team.name };
        });
        return Result.ok(teams);
    }
}

export const ListReviewCandidateTeamsUseCase =
    ListReviewCandidateTeamsUseCaseAbstraction.createImplementation({
        implementation: ListReviewCandidateTeamsUseCaseImpl,
        dependencies: [ReviewTeamLoader, Logger]
    });
