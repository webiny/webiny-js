const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const SAFE_PREFIXES = ["/", "#", "?"];
const SAFE_SCHEMES = ["http://", "https://", "mailto:", "tel:"];

export function isSafeMenuUrl(url: string): boolean {
    const value = url.trim();
    if (!value || CONTROL_CHARACTERS.test(value)) {
        return false;
    }
    if (SAFE_PREFIXES.some(prefix => value.startsWith(prefix))) {
        return true;
    }
    const lower = value.toLowerCase();
    return SAFE_SCHEMES.some(scheme => lower.startsWith(scheme));
}
