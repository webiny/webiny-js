import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ListTeamsUseCase } from "@webiny/api-core/features/security/teams/ListTeams/index.js";
import type { Team } from "@webiny/api-core/types/security.js";

export interface IReviewTeamLoader {
    load(ids: string[]): Promise<Result<Team[], ListTeamsUseCase.Error>>;
}

export const ReviewTeamLoader = createAbstraction<IReviewTeamLoader>("ReviewTeamLoader");

export namespace ReviewTeamLoader {
    export type Interface = IReviewTeamLoader;
    export type Error = ListTeamsUseCase.Error;
}
