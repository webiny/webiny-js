import { createAbstraction } from "@webiny/feature/api";
import type { FolderReadRule } from "../FolderReadRule.js";

export interface CandidateFolderUser {
    id: string;
    teams?: string[];
}

export interface CandidateFolderReadRuleParams {
    folderId: string;
    users: CandidateFolderUser[];
}

export interface ICandidateFolderReadRules {
    create(params: CandidateFolderReadRuleParams): FolderReadRule;
}

export const CandidateFolderReadRules = createAbstraction<ICandidateFolderReadRules>(
    "Workflows/CandidateFolderReadRules"
);

export namespace CandidateFolderReadRules {
    export type Interface = ICandidateFolderReadRules;
    export type User = CandidateFolderUser;
    export type Params = CandidateFolderReadRuleParams;
}
