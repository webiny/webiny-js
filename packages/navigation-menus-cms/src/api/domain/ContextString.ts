export class ContextString {
    static read(context: Record<string, unknown>, name: string): string | undefined {
        const value = Object.hasOwn(context, name) ? context[name] : undefined;
        return typeof value === "string" && value !== "" ? value : undefined;
    }
}
