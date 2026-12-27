import type { BaseTransformContext } from "@webiny/data-pipeline";
import type { Commands } from "@webiny/data-pipeline";
import type { Processor } from "@webiny/data-pipeline";
import type { CopyTarget } from "./CopyTarget.js";
import { WriteTenantData } from "./WriteTenantData.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

type Context = BaseTransformContext.Interface<TenantDataRecord>;

export class TenantDataProcessor implements Processor.Interface<Context> {
    public constructor(
        private readonly kind: TenantDataKind,
        private readonly target: CopyTarget
    ) {}

    public onEnd(ctx: Context): void {
        ctx.addCommand(WriteTenantData.create(ctx.record));
    }

    public async execute(commands: Commands): Promise<void> {
        const writes = commands.get<WriteTenantData>(WriteTenantData.key);
        if (writes.length === 0) {
            return;
        }
        await this.target.write(
            this.kind,
            writes.map(write => write.record)
        );
    }
}
