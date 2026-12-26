import type { OriginProbe } from "../abstractions.js";

/**
 * Answers with `reachable` at once. With `holding` set, it keeps every answer until the test gives
 * one with `answerOldest()`.
 */
export class FakeOriginProbe implements OriginProbe.Interface {
    reachable = true;
    holding = false;
    readonly calls: string[] = [];
    private held: Array<(reachable: boolean) => void> = [];

    isReachable(origin: string): Promise<boolean> {
        this.calls.push(origin);
        if (!this.holding) {
            return Promise.resolve(this.reachable);
        }
        return new Promise(resolve => {
            this.held.push(resolve);
        });
    }

    answerOldest(reachable: boolean): void {
        const answer = this.held.shift();
        answer?.(reachable);
    }
}
