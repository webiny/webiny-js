export interface ReviewConfigValue {
    teams: string[];
    // The stored assignment object, carried unchanged (R270); null when the config has none.
    assignment: Record<string, unknown> | null;
}

export class ReviewConfig {
    public static read(config: unknown): ReviewConfigValue {
        if (!ReviewConfig.isRecord(config)) {
            return { teams: [], assignment: null };
        }
        const teams = Array.isArray(config.teams) ? config.teams : [];
        const assignment = ReviewConfig.isRecord(config.assignment) ? config.assignment : null;

        return {
            teams: teams.filter((team): team is string => typeof team === "string"),
            assignment
        };
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
