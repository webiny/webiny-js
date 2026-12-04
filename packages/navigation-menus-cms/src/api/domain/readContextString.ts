/** A non-empty string from a preview or placeholders context, else `undefined`. */
export function readContextString(
    context: Record<string, unknown>,
    name: string
): string | undefined {
    const value = Object.hasOwn(context, name) ? context[name] : undefined;
    return typeof value === "string" && value !== "" ? value : undefined;
}
