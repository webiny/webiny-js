import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { MultiSelect } from "@webiny/admin-ui";
import type { IConsentPresenter } from "./abstractions.js";

export interface ConsentTenantProps {
    presenter: IConsentPresenter;
}

/**
 * The tenants the grant covers, as a dropdown of every tenant the person can use, even with a single
 * tenant, so they see it's a choice. The tenant Admin is in starts ticked.
 */
export const ConsentTenant = createReactiveComponent(function ConsentTenant({
    presenter
}: ConsentTenantProps) {
    const { consent } = presenter.vm;
    if (!consent) {
        return null;
    }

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
});
