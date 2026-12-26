import { createAbstraction } from "@webiny/feature/api";
import type { FolderReadRule } from "../FolderReadRule.js";

export interface CandidateUser {
    id: string;
    displayName: string;
    teams?: string[];
}

export interface CandidateReadParams {
    users: CandidateUser[];
    check: () => Promise<boolean>;
    limit?: number;
    folderRule?: FolderReadRule;
    teamCheck?: boolean;
}

export interface ICandidateReadAccess {
    filterReadable(params: CandidateReadParams): Promise<string[]>;
}

export const CandidateReadAccess = createAbstraction<ICandidateReadAccess>("CandidateReadAccess");

export namespace CandidateReadAccess {
    export type Interface = ICandidateReadAccess;
    export type User = CandidateUser;
    export type ReadParams = CandidateReadParams;
}
