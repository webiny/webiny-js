import React from "react";
import { MultiSelect } from "@webiny/admin-ui";
import type { IConsentCommands } from "./abstractions.js";
import type { IConsentViewModel } from "./abstractions.js";

export interface ConsentTenantProps {
    consent: IConsentViewModel;
    presenter: IConsentCommands;
}

/**
 * The tenants the grant covers, as a dropdown of every tenant the person can use, even with a single
 * tenant, so they see it's a choice. The tenant Admin is in starts ticked.
 */
export const ConsentTenant = ({ consent, presenter }: ConsentTenantProps) => {
    return (
        <MultiSelect
            label={"Tenants"}
            description={"The app gets access in the tenants you pick, and no others."}
            placeholder={"Pick at least one tenant"}
            value={consent.tenantIds}
            options={consent.tenantOptions}
            displayResetAction={false}
            disabled={consent.answering}
            onChange={tenantIds => presenter.selectTenants(tenantIds)}
        />
    );
};
