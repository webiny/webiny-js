import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

const MODES: TrailingSlashMode[] = ["leave", "add", "remove"];

// Invalid values are skipped, as the API's settings cascade drops them.
export class EffectiveTrailingSlash {
    static readonly KEY = "trailingSlash";

    private constructor(private readonly mode: TrailingSlashMode | null) {}

    // `values` are most specific first.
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
