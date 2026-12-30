export class SettingsStorageValue {
    public static isObject(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }

    public static parseObject(value: unknown): Record<string, unknown> {
        // The storage layer may already hand over the parsed object.
        if (SettingsStorageValue.isObject(value)) {
            return value;
        }
        if (typeof value !== "string") {
            return {};
        }
        try {
            const parsed: unknown = JSON.parse(value);
            if (SettingsStorageValue.isObject(parsed)) {
                return parsed;
            }
            return {};
        } catch {
            return {};
        }
    }
}
