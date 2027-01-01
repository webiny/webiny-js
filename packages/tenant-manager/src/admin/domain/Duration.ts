/* How long something took, as a person would say it. */
export class Duration {
    private constructor(private readonly seconds: number) {}

    /* Two clocks can differ, so it's never negative. */
    static between(start: string, end: string): Duration {
        const ms = Date.parse(end) - Date.parse(start);
        return new Duration(Math.max(0, Math.round(ms / 1000)));
    }

    toString(): string {
        const { seconds } = this;
        if (seconds < 1) {
            return "less than 1 s";
        }
        if (seconds < 60) {
            return `${seconds} s`;
        }
        const minutes = Math.floor(seconds / 60);
        return minutes < 60
            ? Duration.join([minutes, "min"], [seconds % 60, "s"])
            : Duration.join([Math.floor(minutes / 60), "h"], [minutes % 60, "min"]);
    }

    private static join(...parts: [number, string][]): string {
        return parts
            .filter(([amount]) => amount > 0)
            .map(([amount, unit]) => `${amount} ${unit}`)
            .join(" ");
    }
}
