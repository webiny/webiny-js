import { TEAMS } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { StorageTeam } from "@webiny/api-core/types/security.js";
import { CopiedRecords } from "./abstractions.js";
import { CoreTables } from "./abstractions.js";
import { CoreTableWriter } from "./CoreTableWriter.js";
import { KnexClient } from "~/feature/KnexClient/index.js";

class TeamsWriterImpl
    extends CoreTableWriter<StorageTeam>
    implements TenantDataWriter.Interface<StorageTeam>
{
    public override readonly kind = TEAMS;

    public constructor(
        tables: CoreTables.Interface,
        scopeTenant: ScopeTenant.Interface,
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface
    ) {
        super(tables.teams, scopeTenant, knex, copied);
    }
}

export const TeamsWriter = TenantDataWriter.createImplementation({
    implementation: TeamsWriterImpl,
    dependencies: [CoreTables, ScopeTenant, KnexClient, CopiedRecords]
});
