import type { BuildLanguageState } from "./abstractions.js";

export class BuildLanguageLineText {
    public static readonly NOT_BUILT = "Not built";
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

    private static failed(errorMessage: string | null): string {
        return `Failed: ${errorMessage ?? ""} The previous version stays live.`;
    }
}
