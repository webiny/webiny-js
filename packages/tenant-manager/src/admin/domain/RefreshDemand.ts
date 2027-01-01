/* What is to be read next, and why. */
export class RefreshDemand {
    private constructor(
        /* Or else only what is known to be changing. */
        readonly everything: boolean,
        private readonly isNews: boolean,
        /* Until the normal wait since the last read is over. */
        readonly canWait: boolean
    ) {}

    static ofChanges(): RefreshDemand {
        return new RefreshDemand(false, false, false);
    }

    static ofEverything(): RefreshDemand {
        return new RefreshDemand(true, false, false);
    }

    /* Because the API said that it changed. */
    asNews(): RefreshDemand {
        return new RefreshDemand(this.everything, true, this.canWait);
    }

    /* Because the API said that it got a bit further, which it can say all the time. */
    asProgress(): RefreshDemand {
        return new RefreshDemand(this.everything, true, true);
    }

    and(other: RefreshDemand | null): RefreshDemand {
        return new RefreshDemand(
            this.everything || (other?.everything ?? false),
            this.isNews || (other?.isNews ?? false),
            this.canWait && (other?.canWait ?? true)
        );
    }

    /*
     * What to read a second time after the normal wait: news can arrive a moment before the API's own
     * lists know of it.
     */
    getFollowUp(): RefreshDemand | null {
        return this.isNews ? new RefreshDemand(this.everything, false, false) : null;
    }
}
