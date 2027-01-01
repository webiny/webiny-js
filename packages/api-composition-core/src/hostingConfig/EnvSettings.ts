export interface EnvSettingsErrorText {
    title: string;
    hint: string;
}

/**
 * Reads settings from the environment and collects what is wrong with them, so a misconfigured API
 * fails with one error naming every missing or invalid variable. Read everything, then `assertValid`.
 */
export class EnvSettings {
    private readonly problems: string[] = [];

    private constructor(private readonly env: Record<string, string | undefined>) {}

    static from(env: Record<string, string | undefined>): EnvSettings {
        return new EnvSettings(env);
    }

    read(name: string): string {
        return this.env[name]?.trim() ?? "";
    }

    /**
     * Secrets are used exactly as given: trimming would change the derived key or signature, so a value
     * with surrounding whitespace would no longer match what was encrypted, hashed or signed with it.
     * A blank value counts as unset.
     */
    readSecret(name: string): string {
        const value = this.env[name] ?? "";
        return value.trim() ? value : "";
    }

    requireSecret(name: string): string {
        const value = this.readSecret(name);
        if (!value) {
            this.addProblem(`${name} is not set.`);
        }
        return value;
    }

    addProblem(problem: string): void {
        this.problems.push(problem);
    }

    assertValid({ title, hint }: EnvSettingsErrorText): void {
        if (this.problems.length === 0) {
            return;
        }
        const message = [title, ...this.problems].join("\n  ");
        throw new Error(`${message}\n${hint}`);
    }
}
