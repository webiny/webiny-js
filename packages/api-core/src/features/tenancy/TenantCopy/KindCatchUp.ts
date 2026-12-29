import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import { NeededRecords } from "./NeededRecords.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

interface KindCatchUpParams {
    source: CopySource;
    target: CopyTarget;
    kind: TenantDataKind;
    round: number;
    pageSize: TenantDataPageSize;
}

/* Carries over what was changed in one kind of data on the old storage. */
export class KindCatchUp {
    private readonly now = new Date();

    public constructor(private readonly params: KindCatchUpParams) {}

    /*
     * Everything at once, deletions too: a record can have a slug, an email or a token that another one
     * had before.
     */
    public async runWhole(): Promise<void> {
        const { source, target, kind, round } = this.params;
        const read = await source.readWhole(kind, this.now);
        const readKeys = new Set(read.map(record => record.key));
        const unseen = await target.listAllUnseen(kind, round);
        const missing = unseen.filter(key => !readKeys.has(key));
        const { records, goneKeys } = await this.lookUp(missing);
        await target.catchUp(kind, {
            round,
            records: [...read, ...records],
            goneKeys,
            absentKeys: [],
            isLastPass: true,
            now: this.now
        });
    }

    /* What was added or changed, a page at a time. Answers where the next page starts. */
    public async runPage(after: string | null): Promise<string | null> {
        const { source, kind, pageSize } = this.params;
        const page = await source.read(kind, { after, now: this.now, ...pageSize });
        if (page.records.length > 0) {
            await this.carryOver(page.records, [], false);
        }
        return page.next;
    }

    /* What the pages didn't have. Answers where to go on. */
    public async runDeletions(after: string | null, isLastPass: boolean): Promise<string | null> {
        const { target, kind, round, pageSize } = this.params;
        const { limit } = pageSize;
        const unseen = await target.listUnseen(kind, { round, after, limit });
        if (unseen.length === 0) {
            return null;
        }
        const first = await this.lookUp(unseen);
        // Together with what needs them, so that nothing is left without its folder in between.
        const dependants = await target.findDependants(kind, first.goneKeys);
        const others = await this.lookUp(dependants.filter(key => !unseen.includes(key)));
        await this.carryOver(
            [...first.records, ...others.records],
            [...first.goneKeys, ...others.goneKeys],
            isLastPass
        );
        return unseen.length < limit ? null : unseen[unseen.length - 1];
    }

    private async carryOver(
        read: TenantDataRecord[],
        goneKeys: string[],
        isLastPass: boolean
    ): Promise<void> {
        const { source, target, kind, round } = this.params;
        const { now } = this;
        const needed = new NeededRecords(kind, source, target);
        const { records, absentKeys } = await needed.addTo(read, now);
        await target.catchUp(kind, {
            round,
            records,
            // What the target asked for can be there, and gone here: a group whose slug another one has now.
            goneKeys: [...new Set([...goneKeys, ...absentKeys])],
            absentKeys,
            isLastPass,
            now
        });
    }

    /* Which of these the source still has, although it didn't list them. */
    private async lookUp(keys: string[]) {
        const { source, kind } = this.params;
        const records = await source.find(kind, keys, this.now);
        const found = new Set(records.map(record => record.key));
        return { records, goneKeys: keys.filter(key => !found.has(key)) };
    }
}
