import { ROLES } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { StorageRole } from "@webiny/api-core/types/security.js";
import { CoreTables } from "./abstractions.js";
import { CoreTableWriter } from "./CoreTableWriter.js";

class RolesWriterImpl
    extends CoreTableWriter<StorageRole>
    implements TenantDataWriter.Interface<StorageRole>
{
    public override readonly kind = ROLES;

    public constructor(tables: CoreTables.Interface, scopeTenant: ScopeTenant.Interface) {
        super(tables.roles, scopeTenant);
    }
}

export const RolesWriter = TenantDataWriter.createImplementation({
    implementation: RolesWriterImpl,
    dependencies: [CoreTables, ScopeTenant]
});
