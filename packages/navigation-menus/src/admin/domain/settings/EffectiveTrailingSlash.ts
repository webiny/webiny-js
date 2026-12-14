import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

const MODES: TrailingSlashMode[] = ["leave", "add", "remove"];

/**
 * The trailing-slash mode a preview applies: the most specific level whose value is a valid mode,
 * as the API's settings cascade drops invalid values; null when no level has one.
 */
export class EffectiveTrailingSlash {
    static readonly KEY = "trailingSlash";

    private constructor(private readonly mode: TrailingSlashMode | null) {}

    /** `values`: the levels' `trailingSlash` values, most specific first. */
    static from(values: unknown[]): EffectiveTrailingSlash {
        for (const value of values) {
            const mode = MODES.find(item => item === value);
            if (mode) {
                return new EffectiveTrailingSlash(mode);
            }
        }
        return new EffectiveTrailingSlash(null);
    }

    value(): TrailingSlashMode | null {
        return this.mode;
    }
}
