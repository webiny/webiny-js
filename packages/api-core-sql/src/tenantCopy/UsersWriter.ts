import { USERS } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { CopiedRecords } from "./abstractions.js";
import { CoreTables } from "./abstractions.js";
import { CoreTableWriter } from "./CoreTableWriter.js";
import { KnexClient } from "~/feature/KnexClient/index.js";

class UsersWriterImpl
    extends CoreTableWriter<AdminUser>
    implements TenantDataWriter.Interface<AdminUser>
{
    public override readonly kind = USERS;

    public constructor(
        tables: CoreTables.Interface,
        scopeTenant: ScopeTenant.Interface,
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface
    ) {
        super(tables.users, scopeTenant, knex, copied);
    }
}

export const UsersWriter = TenantDataWriter.createImplementation({
    implementation: UsersWriterImpl,
    dependencies: [CoreTables, ScopeTenant, KnexClient, CopiedRecords]
});
