import type { RoutingUser } from "./types.js";
import { RoutingCandidates } from "./RoutingCandidates.js";

export class RoutingCandidateOrder {
    private constructor(private readonly candidates: RoutingUser[]) {}

    static of(candidates: RoutingUser[]): RoutingCandidateOrder {
        return new RoutingCandidateOrder([...candidates]);
    }

    roundRobin(lastAssigneeId: string | null): RoutingUser[] {
        if (!lastAssigneeId) {
            return [...this.candidates];
        }
        const index = this.candidates.findIndex(candidate => candidate.id > lastAssigneeId);
        if (index === -1) {
            return [...this.candidates];
        }
        return [...this.candidates.slice(index), ...this.candidates.slice(0, index)];
    }

    leastLoaded(
        loads: ReadonlyMap<string, number>,
        lastAssignedOn: ReadonlyMap<string, string>
    ): RoutingUser[] {
        return [...this.candidates].sort((a, b) => {
            const load = (loads.get(a.id) ?? 0) - (loads.get(b.id) ?? 0);
            if (load !== 0) {
                return load;
            }
            const aOn = lastAssignedOn.get(a.id);
            const bOn = lastAssignedOn.get(b.id);
            if (aOn !== bOn) {
                if (!aOn) {
                    return -1;
                }
                if (!bOn) {
                    return 1;
                }
                const time = Date.parse(aOn) - Date.parse(bOn);
                if (time !== 0) {
                    return time;
                }
            }
            return RoutingCandidates.compareIds(a.id, b.id);
        });
    }
}
