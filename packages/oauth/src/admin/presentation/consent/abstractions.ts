export interface IConsentTenantOption {
    label: string;
    value: string;
}

/**
 * What the consent card shows, the same on the authorize screen and the Device page.
 */
export interface IConsentViewModel {
    clientName: string;
    // An `https` logo the app registered, or `null`.
    clientLogoUri: string | null;
    // Who the app is and how far its name can be trusted.
    clientNote: string;
    // "<client> will be able to do everything you can do in <tenant>."
    statement: string;
    // A line under the statement: where the browser returns, or which code to compare.
    details: string;
    signedInAs: string;
    tenantId: string;
    tenantOptions: IConsentTenantOption[];
    canSwitchTenant: boolean;
    // Allow or Deny was clicked and the answer is on its way.
    answering: boolean;
}

/**
 * What the consent card calls. Both consent presenters implement it.
 */
export interface IConsentCommands {
    allow(): Promise<void>;
    deny(): Promise<void>;
    // Reopens Admin in that tenant on the same request.
    switchTenant(tenantId: string): void;
}
