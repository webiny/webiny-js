import { AncestorTrail } from "./AncestorTrail.js";
import type { ChangeDescription } from "./ChangeDescription.js";

/**
 * The changed fields of one save that share their containing fields.
 *
 * Four fields under the same variant would otherwise state that variant four times. Said once above
 * the fields that share it, it is orientation instead of noise.
 */
export class ChangeGroup {
    private constructor(
        readonly trail: AncestorTrail,
        readonly fields: readonly ChangeDescription[]
    ) {}

    /**
     * Groups in the order their paths first appear: the changeset is in the order the differ walked
     * the entry, which is the order a reader sees the fields in the form.
     */
    static byPath(changes: readonly ChangeDescription[]): ChangeGroup[] {
        const order: string[] = [];
        const groups = new Map<string, ChangeDescription[]>();

        for (const change of changes) {
            const key = AncestorTrail.of(change.ancestors).key();
            const existing = groups.get(key);

            if (existing) {
                existing.push(change);
                continue;
            }

            groups.set(key, [change]);
            order.push(key);
        }

        return order.map(key => {
            const fields = groups.get(key)!;
            const trail = AncestorTrail.of(fields[0]!.ancestors);
            return new ChangeGroup(trail, fields);
        });
    }
}
