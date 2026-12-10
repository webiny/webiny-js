/**
 * How long to wait before probing an unreachable origin again: 2s, then doubling, capped at 30s.
 * Starting a dev server takes a few seconds, so the first checks are quick. A frontend that stays
 * down is then checked twice a minute, not every few seconds for as long as the editor is open.
 */
export class ReachabilityBackoff {
    private static readonly FIRST_DELAY_MS = 2000;
    private static readonly MAX_DELAY_MS = 30000;

    private constructor(private readonly delayMs: number) {}

    static start(): ReachabilityBackoff {
        return new ReachabilityBackoff(ReachabilityBackoff.FIRST_DELAY_MS);
    }

    get delay(): number {
        return this.delayMs;
    }

    next(): ReachabilityBackoff {
        const doubled = this.delayMs * 2;
        const delay = Math.min(doubled, ReachabilityBackoff.MAX_DELAY_MS);
        return new ReachabilityBackoff(delay);
    }
}
