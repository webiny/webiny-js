export interface AutomationConfigValue {
    automationId: string;
    settings: Record<string, unknown>;
}

export class AutomationConfig {
    public static read(config: unknown): AutomationConfigValue {
        if (!AutomationConfig.isRecord(config)) {
            return { automationId: "", settings: {} };
        }
        const automationId = typeof config.automationId === "string" ? config.automationId : "";
        const settings = AutomationConfig.isRecord(config.settings) ? config.settings : {};

        return { automationId, settings };
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
