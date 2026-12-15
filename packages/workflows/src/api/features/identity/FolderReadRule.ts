import type { CandidateFolderReadRules } from "./CandidateFolderReadRules/index.js";

export interface FolderReadRule {
    canReadFolder(folderId: string): Promise<boolean>;
    deniesIndividually(user: CandidateFolderReadRules.User): Promise<boolean>;
}
