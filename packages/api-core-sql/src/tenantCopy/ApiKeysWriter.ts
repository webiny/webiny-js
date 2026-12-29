import { API_KEYS } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { StorageApiKey } from "@webiny/api-core/types/security.js";
import { CopiedRecords } from "./abstractions.js";
import { CoreTables } from "./abstractions.js";
import { CoreTableWriter } from "./CoreTableWriter.js";
import { KnexClient } from "~/feature/KnexClient/index.js";

class ApiKeysWriterImpl
    extends CoreTableWriter<StorageApiKey>
    implements TenantDataWriter.Interface<StorageApiKey>
{
    public override readonly kind = API_KEYS;

    public constructor(
        tables: CoreTables.Interface,
        scopeTenant: ScopeTenant.Interface,
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface
    ) {
        super(tables.apiKeys, scopeTenant, knex, copied);
    }
}

export const ApiKeysWriter = TenantDataWriter.createImplementation({
    implementation: ApiKeysWriterImpl,
    dependencies: [CoreTables, ScopeTenant, KnexClient, CopiedRecords]
});
