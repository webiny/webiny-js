import { createAbstraction } from "@webiny/feature/api";

export interface ITeamReadShortcut {
    isEnabled(): boolean;
}

export const TeamReadShortcut = createAbstraction<ITeamReadShortcut>("Workflows/TeamReadShortcut");

export namespace TeamReadShortcut {
    export type Interface = ITeamReadShortcut;
}
