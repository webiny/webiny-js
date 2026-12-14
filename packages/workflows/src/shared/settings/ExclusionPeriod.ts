// How long a workflow exclusion lasts (spec 4.4): until `endsOn`, or until it is removed.
export class ExclusionPeriod {
    private constructor(private readonly endsOn: string | null | undefined) {}

    public static from(endsOn: string | null | undefined): ExclusionPeriod {
        return new ExclusionPeriod(endsOn);
    }

    /*
     * Whether the exclusion applies at `now` (epoch milliseconds). A missing end is no end, so the
     * exclusion stays active until it is removed (R320); an expired one stays stored until removed
     * (D105) but is not active.
     */
    public isActiveAt(now: number): boolean {
        if (!this.endsOn) {
            return true;
        }
        return Date.parse(this.endsOn) > now;
    }
}
