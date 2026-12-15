/** A string read from a preview or placeholders context. */
export class ContextString {
    /** A non-empty string from the context, else `undefined`. */
    static read(context: Record<string, unknown>, name: string): string | undefined {
        const value = Object.hasOwn(context, name) ? context[name] : undefined;
        return typeof value === "string" && value !== "" ? value : undefined;
    }
}
