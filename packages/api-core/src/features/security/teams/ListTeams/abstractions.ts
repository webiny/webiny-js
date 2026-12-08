import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Team } from "../shared/types.js";
import type { ListTeamsInput } from "../shared/types.js";
import { TeamsRepository } from "../shared/abstractions.js";
import { NotAuthorizedError } from "../shared/errors.js";

export interface IListTeamsErrors {
    notAuthorized: NotAuthorizedError;
}

type ListTeamsError = IListTeamsErrors[keyof IListTeamsErrors] | TeamsRepository.Error;

export interface IListTeams {
    execute(params?: ListTeamsInput): Promise<Result<Team[], ListTeamsError>>;
}

/** List all teams. */
export const ListTeamsUseCase = createAbstraction<IListTeams>("ListTeamsUseCase");

export namespace ListTeamsUseCase {
    export type Interface = IListTeams;
    export type Error = ListTeamsError;
}
