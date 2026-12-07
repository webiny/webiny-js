/** The arguments yargs parsed, read with the type each option was declared with. */
export class ParsedArgs {
    constructor(private readonly args: Record<string, unknown>) {}

    // `undefined` when it wasn't given or is empty.
    string(name: string): string | undefined {
        const value = this.args[name];
        if (typeof value === "string" && value !== "") {
            return value;
        }
        return undefined;
    }

    boolean(name: string): boolean {
        return this.args[name] === true;
    }
}
