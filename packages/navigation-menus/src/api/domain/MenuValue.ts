/** Structural equality of menu values (node data, settings, trees); `undefined` keys count as absent. */
export class MenuValue {
    static equals(a: unknown, b: unknown): boolean {
        if (a === b) {
            return true;
        }
        if (Array.isArray(a) || Array.isArray(b)) {
            if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
                return false;
            }
            return a.every((item, index) => MenuValue.equals(item, b[index]));
        }
        if (MenuValue.isPlainObject(a) && MenuValue.isPlainObject(b)) {
            const keysA = Object.keys(a).filter(key => a[key] !== undefined);
            const keysB = Object.keys(b).filter(key => b[key] !== undefined);
            if (keysA.length !== keysB.length) {
                return false;
            }
            return keysA.every(key => key in b && MenuValue.equals(a[key], b[key]));
        }
        return false;
    }

    private static isPlainObject(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
