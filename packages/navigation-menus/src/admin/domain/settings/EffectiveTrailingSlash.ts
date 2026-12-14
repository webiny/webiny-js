import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

const MODES: unknown[] = ["leave", "add", "remove"];

/**
 * The trailing-slash mode a preview applies: the most specific level whose value is a valid mode,
 * as the API's settings cascade drops invalid values; null when no level has one.
 */
export class EffectiveTrailingSlash {
    /** The setting key of the trailing-slash mode. */
    static readonly KEY = "trailingSlash";

    private constructor(private readonly mode: TrailingSlashMode | null) {}

    /** `values`: the levels' `trailingSlash` values, most specific first. */
    static from(values: unknown[]): EffectiveTrailingSlash {
        for (const value of values) {
            if (MODES.includes(value)) {
                return new EffectiveTrailingSlash(value as TrailingSlashMode);
            }
        }
        return new EffectiveTrailingSlash(null);
    }

    value(): TrailingSlashMode | null {
        return this.mode;
    }
}
