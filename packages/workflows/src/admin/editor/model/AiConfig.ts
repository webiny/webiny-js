export interface AiConfigValue {
    instructions: string;
    model: string;
    // Includes names no tool lists any more; they are kept on save (R275).
    tools: string[];
}

export class AiConfig {
    public static read(config: unknown): AiConfigValue {
        if (!AiConfig.isRecord(config)) {
            return { instructions: "", model: "", tools: [] };
        }
        const instructions = typeof config.instructions === "string" ? config.instructions : "";
        const model = typeof config.model === "string" ? config.model : "";
        const tools = Array.isArray(config.tools) ? config.tools : [];

        return {
            instructions,
            model,
            tools: tools.filter((tool): tool is string => typeof tool === "string")
        };
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
