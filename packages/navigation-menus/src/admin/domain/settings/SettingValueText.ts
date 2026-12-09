export class SettingValueText {
    private constructor(private readonly text: string) {}

    static from(value: unknown): SettingValueText {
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
