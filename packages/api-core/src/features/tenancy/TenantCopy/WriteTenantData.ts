import type { Command } from "@webiny/data-pipeline";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

export class WriteTenantData implements Command {
    public static readonly key = "WRITE_TENANT_DATA";

    public readonly key = WriteTenantData.key;

    private constructor(public readonly record: TenantDataRecord) {}

    public static create(record: TenantDataRecord): WriteTenantData {
        return new WriteTenantData(record);
    }
}
