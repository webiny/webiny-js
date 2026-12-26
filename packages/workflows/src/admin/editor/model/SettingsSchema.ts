export interface MissingSetting {
    key: string;
    label: string;
}

export class SettingsSchema {
    private constructor(private readonly schema: Record<string, unknown> | null) {}

    public static read(schema: unknown): SettingsSchema {
        return new SettingsSchema(SettingsSchema.isRecord(schema) ? schema : null);
    }

    public userKeys(): string[] {
        return this.keysWithUi("user");
    }

    public teamKeys(): string[] {
        return this.keysWithUi("team");
    }

    public hasUserSetting(): boolean {
        return this.userKeys().length > 0;
    }

    public hasTeamSetting(): boolean {
        return this.teamKeys().length > 0;
    }

    public description(): string | null {
        const description = this.schema?.description;
        if (typeof description === "string" && description !== "") {
            return description;
        }
        return null;
    }

    public missingRequired(settings: Record<string, unknown>): MissingSetting[] {
        const schema = this.schema;
        if (schema === null || !Array.isArray(schema.required)) {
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

    private keysWithUi(ui: string): string[] {
        const properties = this.schema?.properties;
        if (!SettingsSchema.isRecord(properties)) {
            return [];
        }
        return Object.entries(properties)
            .filter(([, property]) => SettingsSchema.isRecord(property) && property.ui === ui)
            .map(([key]) => key);
    }

    private static isMissing(value: unknown): boolean {
        return value === undefined || value === null || value === "";
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
