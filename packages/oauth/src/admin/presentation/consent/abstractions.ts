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
    // "<client> will be able to do everything you can do in <tenants>."
    statement: string;
    // A line under the statement: where the browser returns, or which code to compare.
    details: string;
    signedInAs: string;
    // The tenants ticked: the ones the grant will cover.
    tenantIds: string[];
    // Every tenant the person can tick, the one Admin is in first.
    tenantOptions: IConsentTenantOption[];
    // Allow or Deny was clicked and the answer is on its way.
    answering: boolean;
    // Allow needs at least one tenant ticked, and no answer on its way.
    canAllow: boolean;
}

/**
 * What the consent card calls. Both consent presenters implement it.
 */
export interface IConsentCommands {
    allow(): Promise<void>;
    deny(): Promise<void>;
    // Ticks exactly these tenants. Ids the screen doesn't offer are ignored.
    selectTenants(tenantIds: string[]): void;
}
