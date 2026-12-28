/** Whether a menu URL may be rendered as a link: http(s), mailto or tel, or starting with /, # or ?. */
export class MenuUrlSafety {
    private static readonly CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
    private static readonly SAFE_PREFIXES = ["/", "#", "?"];
    private static readonly SAFE_SCHEMES = ["http://", "https://", "mailto:", "tel:"];

    static isSafe(url: string): boolean {
        const value = url.trim();
        if (!value || MenuUrlSafety.CONTROL_CHARACTERS.test(value)) {
            return false;
        }
        if (MenuUrlSafety.SAFE_PREFIXES.some(prefix => value.startsWith(prefix))) {
            return true;
        }
        const lower = value.toLowerCase();
        return MenuUrlSafety.SAFE_SCHEMES.some(scheme => lower.startsWith(scheme));
    }
}
