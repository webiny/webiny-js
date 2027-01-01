import type { BaseTransformContext } from "@webiny/data-pipeline";
import type { Commands } from "@webiny/data-pipeline";
import type { Processor } from "@webiny/data-pipeline";
import type { CopyTarget } from "./CopyTarget.js";
import type { NeededRecords } from "./NeededRecords.js";
import { WriteTenantData } from "./WriteTenantData.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

type Context = BaseTransformContext.Interface<TenantDataRecord>;

export class TenantDataProcessor implements Processor.Interface<Context> {
    public constructor(
        private readonly kind: TenantDataKind,
        private readonly target: CopyTarget,
        private readonly needed: NeededRecords
    ) {}

    public onEnd(ctx: Context): void {
        ctx.addCommand(WriteTenantData.create(ctx.record));
    }

    public async execute(commands: Commands): Promise<void> {
        const writes = commands.get<WriteTenantData>(WriteTenantData.key);
        if (writes.length === 0) {
            return;
        }
        const read = writes.map(write => write.record);
        // A folder that was created during the copy can sort before the place where the copy is now.
        const { records } = await this.needed.addTo(read, new Date());
        await this.target.write(
            this.kind,
            records.filter(record => !record.skipped)
        );
    }
}
