/** The texts of one scope list item. */
export class SettingsScopeItemTexts {
    private constructor(
        private readonly setCount: number,
        private readonly errorCount: number
    ) {}

    static from(setCount: number, errorCount = 0): SettingsScopeItemTexts {
        return new SettingsScopeItemTexts(setCount, errorCount);
    }

    get errorTag(): string | null {
        if (this.errorCount === 0) {
            return null;
        }
        return this.errorCount === 1 ? "1 error" : `${this.errorCount} errors`;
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
