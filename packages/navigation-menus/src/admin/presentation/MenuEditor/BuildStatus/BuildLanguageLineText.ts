import type { BuildLanguageLine } from "./abstractions.js";

/** The text of one language line in the build details. */
export class BuildLanguageLineText {
    public static readonly NOT_BUILT = "Not built";

    /** A failed line: its error, then that the previous version stays live. */
    public static failed(line: BuildLanguageLine): string {
        return `Failed: ${line.errorMessage ?? ""} The previous version stays live.`;
    }
}
