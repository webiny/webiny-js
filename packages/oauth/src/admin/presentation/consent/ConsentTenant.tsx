import React from "react";
import { Select } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { IConsentCommands } from "./abstractions.js";
import type { IConsentViewModel } from "./abstractions.js";

export interface ConsentTenantProps {
    consent: IConsentViewModel;
    presenter: IConsentCommands;
}

/**
 * The tenant the grant is for. A person with access to several tenants can pick another one;
 * Admin then reopens in it on the same request.
 */
export const ConsentTenant = ({ consent, presenter }: ConsentTenantProps) => {
    if (!consent.canSwitchTenant) {
        const tenant = consent.tenantOptions[0];
        return (
            <Text as={"div"} size={"sm"}>
                Tenant: <strong>{tenant.label}</strong>
            </Text>
        );
    }

    return (
        <Select
            label={"Tenant"}
            description={"The client gets access in this tenant only."}
            value={consent.tenantId}
            options={consent.tenantOptions}
            disabled={consent.answering}
            onChange={tenantId => presenter.switchTenant(tenantId)}
        />
    );
};
