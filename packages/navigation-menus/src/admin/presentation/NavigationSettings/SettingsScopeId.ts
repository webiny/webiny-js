const LANGUAGE_PREFIX = "language:";

/** The id of a settings scope: "global" or "language:<code>". */
export class SettingsScopeId {
    static readonly GLOBAL = "global";

    static language(code: string): string {
        return `${LANGUAGE_PREFIX}${code}`;
    }

    /** The language code of a language scope id, else null. */
    static languageCode(id: string): string | null {
        return id.startsWith(LANGUAGE_PREFIX) ? id.slice(LANGUAGE_PREFIX.length) : null;
    }
}
