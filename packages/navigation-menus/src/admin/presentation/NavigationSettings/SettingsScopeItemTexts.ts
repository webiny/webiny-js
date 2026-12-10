/** The texts of one scope list item. */
export class SettingsScopeItemTexts {
    private constructor(private readonly setCount: number) {}

    static from(setCount: number): SettingsScopeItemTexts {
        return new SettingsScopeItemTexts(setCount);
    }

    get description(): string {
        if (this.setCount === 0) {
            return "Nothing set";
        }
        return this.setCount === 1 ? "1 value set" : `${this.setCount} values set`;
    }

    get tag(): string | null {
        return this.setCount > 0 ? `${this.setCount} set` : null;
    }
}
