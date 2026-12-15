import type { JsonSchema } from "@webiny/app-admin/features/formModel/jsonSchema/JsonSchema.js";

export interface MissingSetting {
    key: string;
    label: string;
}

export class SettingsSchema {
    public static userKeys(schema: JsonSchema | null): string[] {
        const record: unknown = schema;
        if (!SettingsSchema.isRecord(record) || !SettingsSchema.isRecord(record.properties)) {
            return [];
        }
        return Object.entries(record.properties)
            .filter(([, property]) => SettingsSchema.isRecord(property) && property.ui === "user")
            .map(([key]) => key);
    }

    public static teamKeys(schema: JsonSchema | null): string[] {
        const record: unknown = schema;
        if (!SettingsSchema.isRecord(record) || !SettingsSchema.isRecord(record.properties)) {
            return [];
        }
        return Object.entries(record.properties)
            .filter(([, property]) => SettingsSchema.isRecord(property) && property.ui === "team")
            .map(([key]) => key);
    }

    public static missingRequired(
        schema: unknown,
        settings: Record<string, unknown>
    ): MissingSetting[] {
        if (!SettingsSchema.isRecord(schema) || !Array.isArray(schema.required)) {
            return [];
        }
        const properties = SettingsSchema.isRecord(schema.properties) ? schema.properties : {};
        const missing: MissingSetting[] = [];

        for (const key of schema.required) {
            if (typeof key !== "string") {
                continue;
            }
            const property = properties[key];
            const definition = SettingsSchema.isRecord(property) ? property : {};
            if ("default" in definition || !SettingsSchema.isMissing(settings[key])) {
                continue;
            }
            const title = definition.title;
            const label = typeof title === "string" && title !== "" ? title : key;
            missing.push({ key, label });
        }

        return missing;
    }

    public static isNonEmpty(value: unknown): boolean {
        if (value === null || value === undefined || value === "") {
            return false;
        }
        if (Array.isArray(value)) {
            return value.some(SettingsSchema.isNonEmpty);
        }
        if (typeof value === "object") {
            return Object.values(value).some(SettingsSchema.isNonEmpty);
        }
        return true;
    }

    private static isMissing(value: unknown): boolean {
        return value === undefined || value === null || value === "";
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
