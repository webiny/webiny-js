import React from "react";
import { Select } from "@webiny/admin-ui";
import type { IConsentCommands } from "./abstractions.js";
import type { IConsentViewModel } from "./abstractions.js";

export interface ConsentTenantProps {
    consent: IConsentViewModel;
    presenter: IConsentCommands;
}

/**
 * The tenant the grant is for, always as a dropdown, even with a single tenant, so the person
 * sees it's a choice. Picking another tenant reopens Admin in it on the same request.
 */
export const ConsentTenant = ({ consent, presenter }: ConsentTenantProps) => {
    return (
        <Select
            label={"Tenant"}
            description={"The client gets access in this tenant only."}
            value={consent.tenantId}
            options={consent.tenantOptions}
            // A grant is always for one tenant, so the field can't be emptied.
            displayResetAction={false}
            disabled={consent.answering}
            onChange={tenantId => presenter.switchTenant(tenantId)}
        />
    );
};
