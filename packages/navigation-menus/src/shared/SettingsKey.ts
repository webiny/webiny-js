/** Settings keys: dot-separated segments; a settings field key may use one `*` for a later segment. */
export class SettingsKey {
    public static readonly WILDCARD = "*";
    private static readonly MAX_KEY_LENGTH = 200;
    private static readonly FIRST_SEGMENT = /^[A-Za-z][A-Za-z0-9_]*$/;
    private static readonly LATER_SEGMENT = /^[A-Za-z0-9_-]+$/;

    static isValid(key: string): boolean {
        return SettingsKey.validate(key, false);
    }

    static isValidFieldKey(key: string): boolean {
        return SettingsKey.validate(key, true);
    }

    static matchesFieldKey(fieldKey: string, key: string): boolean {
        const fieldSegments = fieldKey.split(".");
        const segments = key.split(".");
        if (fieldSegments.length !== segments.length) {
            return false;
        }
        return fieldSegments.every(
            (segment, index) =>
                (index > 0 && segment === SettingsKey.WILDCARD) || segment === segments[index]
        );
    }

    private static validate(key: string, allowWildcard: boolean): boolean {
        if (
            typeof key !== "string" ||
            key.length === 0 ||
            key.length > SettingsKey.MAX_KEY_LENGTH
        ) {
            return false;
        }
        const segments = key.split(".");
        const wildcards = segments.filter(segment => segment === SettingsKey.WILDCARD);
        if (wildcards.length > 1) {
            return false;
        }
        return segments.every((segment, index) => {
            if (index === 0) {
                return SettingsKey.FIRST_SEGMENT.test(segment);
            }
            if (allowWildcard && segment === SettingsKey.WILDCARD) {
                return true;
            }
            return SettingsKey.LATER_SEGMENT.test(segment);
        });
    }
}
