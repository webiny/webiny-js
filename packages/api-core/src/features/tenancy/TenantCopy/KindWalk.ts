import type { ITenantDataPlace } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import { TenantCopyCheckpointNotUsableError } from "./errors.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";

interface KindWalkParams {
    kinds: TenantDataKind[];
    /* Answers where the next part of the kind starts, or `null` after the last one. */
    visitPart(kind: TenantDataKind, after: string | null): Promise<string | null>;
    /* Save the place here, and answer `stop` to end the walk there. */
    afterPart(place: ITenantDataPlace): Promise<TenantCopier.Decision>;
}

/* Goes through the kinds of a tenant's data, part by part. It can stop after any part. */
export class KindWalk {
    public constructor(private readonly params: KindWalkParams) {}

    /* Answers `false` when it stopped before the end. */
    public async run(from: ITenantDataPlace | null): Promise<boolean> {
        const { kinds, visitPart, afterPart } = this.params;
        const start = from ? kinds.findIndex(kind => kind.id === from.kind) : 0;
        if (start === -1) {
            throw new TenantCopyCheckpointNotUsableError(from!.kind);
        }

        let after = from?.after ?? null;
        for (let index = start; index < kinds.length;) {
            after = await visitPart(kinds[index], after);
            if (after === null) {
                index++;
            }
            const next = kinds[index];
            if (next && (await afterPart({ kind: next.id, after })) === "stop") {
                return false;
            }
        }
        return true;
    }
}
