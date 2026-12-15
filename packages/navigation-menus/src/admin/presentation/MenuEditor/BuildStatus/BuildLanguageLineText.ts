import type { BuildLanguageState } from "./abstractions.js";

/** The text of one language line in the build details. */
export class BuildLanguageLineText {
    public static readonly NOT_BUILT = "Not built";
    /** A live line's text, followed by when it was built. */
    public static readonly LIVE_BEFORE = "Live · built ";

    public static of(state: BuildLanguageState, errorMessage: string | null): string {
        switch (state) {
            case "failed":
                return BuildLanguageLineText.failed(errorMessage);
            case "live":
                return BuildLanguageLineText.LIVE_BEFORE;
            case "notBuilt":
                return BuildLanguageLineText.NOT_BUILT;
        }
    }

    /** A failed line: its error, then that the previous version stays live. */
    private static failed(errorMessage: string | null): string {
        return `Failed: ${errorMessage ?? ""} The previous version stays live.`;
    }
}
