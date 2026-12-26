export interface RuleFieldMessages {
    target: string | null;
    requesterUser: string | null;
    requesterTeam: string | null;
    folder: string | null;
    hasError: boolean;
    warnings: string[];
}
