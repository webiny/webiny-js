import zod from "zod";

export interface AutomationStepConfig {
    automationId: string;
    settings: Record<string, unknown>;
}

export const automationStepConfigSchema = zod.object({
    automationId: zod.string().min(1),
    settings: zod.record(zod.string(), zod.unknown())
});
