export class SettingValueText {
    private constructor(private readonly text: string) {}

    /** The label of a value that is a key of `valueLabels`, else the value as text. */
    static from(
        value: unknown,
        valueLabels: Record<string, string> | null = null
    ): SettingValueText {
        if (typeof value === "string" && valueLabels && Object.hasOwn(valueLabels, value)) {
            return new SettingValueText(valueLabels[value]);
        }
        if (typeof value === "string") {
            return new SettingValueText(value);
        }
        if (value === undefined) {
            return new SettingValueText("");
        }
        return new SettingValueText(JSON.stringify(value));
    }

    toString(): string {
        return this.text;
    }
}
