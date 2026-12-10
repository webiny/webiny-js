/**
 * Reads the non-optional dependency tokens out of a source file's `dependencies` arrays.
 *
 * Its own class so its matching can be tested. It has been wrong twice, both times with false
 * positives, which is the direction that does damage: a guard that cries wolf trains people to
 * widen the allowlist.
 *
 * - An early version matched from `dependencies: [` to the next `})` anywhere in the file, which in
 *   a GraphQL factory swept up every capitalised identifier after the array.
 * - It then read capitalised words out of comments inside an array, so explaining why a dependency
 *   was optional reported the explanation as a dependency.
 */
export class DependencyScan {
    /** Stops at the array's own closing bracket, allowing one level of `[Token, { ... }]`. */
    private static readonly ARRAY = /dependencies:\s*\[((?:[^[\]]|\[[^\]]*\])*)\]/g;
    private static readonly OPTIONAL = /\[\s*[A-Za-z]+\s*,\s*\{[^}]*optional:\s*true[^}]*\}\s*\]/g;
    private static readonly TOKEN = /\b([A-Z][A-Za-z]+)\b/g;

    static requiredTokens(source: string): string[] {
        const tokens: string[] = [];
        // Comments first: a sentence inside an array is prose, not tokens.
        const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

        for (const array of code.matchAll(DependencyScan.ARRAY)) {
            const required = array[1]!.replace(DependencyScan.OPTIONAL, "");
            for (const token of required.matchAll(DependencyScan.TOKEN)) {
                tokens.push(token[1]!);
            }
        }

        return tokens;
    }
}
