import { createAbstraction } from "@webiny/feature/api";

export interface ICurrentUserTeams {
    getTeamIds(): Promise<string[]>;
}

export const CurrentUserTeams = createAbstraction<ICurrentUserTeams>("CurrentUserTeams");

export namespace CurrentUserTeams {
    export type Interface = ICurrentUserTeams;
}
