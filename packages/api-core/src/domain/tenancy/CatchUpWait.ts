/* Plain JSON. */
export interface CatchUpWaitData {
    since: string;
}

/*
 * Work from the old storage that can't go on before the new one has what the work did there. All of that
 * was done before the wait began.
 */
export class CatchUpWait {
    private static readonly MIN_CHECK_SECONDS = 10;
    /* Step Functions ends an execution after 25,000 events, and a wait can last until root steps in. */
    private static readonly MAX_CHECK_SECONDS = 15 * 60;

    private constructor(public readonly since: Date) {}

    static start(now: Date): CatchUpWait {
        return new CatchUpWait(now);
    }

    /* Of something that says itself since when it waits, if it already does. */
    static resume(waitingSince: string | undefined, now: Date): CatchUpWait {
        return waitingSince ? new CatchUpWait(new Date(waitingSince)) : CatchUpWait.start(now);
    }

    static fromStored({ since }: CatchUpWaitData): CatchUpWait {
        return new CatchUpWait(new Date(since));
    }

    /* The longer it waits, the less often it checks. */
    getSecondsToNextCheck(now: Date): number {
        const waitedSeconds = (now.getTime() - this.since.getTime()) / 1000;
        const seconds = Math.max(Math.ceil(waitedSeconds / 4), CatchUpWait.MIN_CHECK_SECONDS);
        return Math.min(seconds, CatchUpWait.MAX_CHECK_SECONDS);
    }

    toData(): CatchUpWaitData {
        return { since: this.since.toISOString() };
    }
}
