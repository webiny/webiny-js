const MAX_KEY_LENGTH = 200;
const FIRST_SEGMENT = /^[A-Za-z][A-Za-z0-9_]*$/;
const LATER_SEGMENT = /^[A-Za-z0-9_-]+$/;

function isValid(key: string, allowWildcard: boolean): boolean {
    if (typeof key !== "string" || key.length === 0 || key.length > MAX_KEY_LENGTH) {
        return false;
    }
    const segments = key.split(".");
    return segments.every((segment, index) => {
        if (index === 0) {
            return FIRST_SEGMENT.test(segment);
        }
        if (allowWildcard && segment === "*") {
            return true;
        }
        return LATER_SEGMENT.test(segment);
    });
}

export function isValidSettingsKey(key: string): boolean {
    return isValid(key, false);
}

export function isValidSettingsFieldKey(key: string): boolean {
    return isValid(key, true);
}

export function matchesSettingsFieldKey(fieldKey: string, key: string): boolean {
    const fieldSegments = fieldKey.split(".");
    const segments = key.split(".");
    if (fieldSegments.length !== segments.length) {
        return false;
    }
    return fieldSegments.every(
        (segment, index) => (index > 0 && segment === "*") || segment === segments[index]
    );
}
