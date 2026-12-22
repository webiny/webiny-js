import { Sha256Hash } from "./Sha256Hash.js";

/** The storage id of a watch record: `w-` plus 32 hex characters of SHA-256 of the kind and key. */
export class WatchRecordId {
    private constructor(private readonly id: string) {}

    static forWatchId(watchId: string): WatchRecordId {
        const hash = Sha256Hash.fromText(`watch\n${watchId}`);
        return new WatchRecordId(`w-${hash.prefix(32)}`);
    }

    static forGroup(groupKey: string): WatchRecordId {
        const hash = Sha256Hash.fromText(`group\n${groupKey}`);
        return new WatchRecordId(`w-${hash.prefix(32)}`);
    }

    toString(): string {
        return this.id;
    }
}
