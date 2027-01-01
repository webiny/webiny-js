import type { ITenantCopyReportPlace } from "./abstractions.js";
import type { TenantCopier } from "./abstractions.js";
import type { CopySource } from "./CopySource.js";
import { UnrecognisedRecords } from "~/domain/tenancy/UnrecognisedRecords.js";

/* Looks for what the copy doesn't have, because no reader knows it. */
export class ReportStage {
    public constructor(private readonly source: CopySource) {}

    /* Answers `null` when it stopped before the end. */
    public async run(
        from: ITenantCopyReportPlace,
        afterPage: (place: ITenantCopyReportPlace) => Promise<TenantCopier.Decision>
    ): Promise<TenantCopier.Report | null> {
        const { counts } = from;
        const unrecognised = UnrecognisedRecords.from(from.unrecognised);
        let after = from.after;
        for (;;) {
            const { keys, next } = await this.source.findUnrecognised(after);
            unrecognised.add(keys);
            if (next === null) {
                return { counts, unrecognised: unrecognised.toData() };
            }
            after = next;
            const place = { after, counts, unrecognised: unrecognised.toData() };
            if ((await afterPage(place)) === "stop") {
                return null;
            }
        }
    }
}
