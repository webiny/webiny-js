/** The `context` argument passed to a settings field: a plain object, otherwise empty. */
export class SettingFieldContext {
    private constructor(private readonly context: Record<string, unknown>) {}

    static from(context: unknown): SettingFieldContext {
        if (SettingFieldContext.isRecord(context)) {
            return new SettingFieldContext(context);
        }
        return new SettingFieldContext({});
    }

    toRecord(): Record<string, unknown> {
        return this.context;
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
