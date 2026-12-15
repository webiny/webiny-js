export class ExclusionPeriod {
    private constructor(private readonly endsOn: string | null | undefined) {}

    public static from(endsOn: string | null | undefined): ExclusionPeriod {
        return new ExclusionPeriod(endsOn);
    }

    public isActiveAt(now: number): boolean {
        if (!this.endsOn) {
            return true;
        }
        return Date.parse(this.endsOn) > now;
    }
}
