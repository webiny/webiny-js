import { GatewayError } from "@webiny/app/errors/index.js";
import { PendingConsentLinkGateway as GatewayAbstraction } from "./abstractions.js";

const STORAGE_KEY = "webiny/oauth/pendingConsentLink";

/*
 * Session storage throws when the browser blocks it (some private modes, storage turned off).
 */
class SessionStoragePendingConsentLinkGatewayImpl implements GatewayAbstraction.Interface {
    read(): string | null {
        try {
            return window.sessionStorage.getItem(STORAGE_KEY);
        } catch (error) {
            throw GatewayError.from(error);
        }
    }

    write(value: string): void {
        try {
            window.sessionStorage.setItem(STORAGE_KEY, value);
        } catch (error) {
            throw GatewayError.from(error);
        }
    }

    remove(): void {
        try {
            window.sessionStorage.removeItem(STORAGE_KEY);
        } catch (error) {
            throw GatewayError.from(error);
        }
    }
}

export const SessionStoragePendingConsentLinkGateway = GatewayAbstraction.createImplementation({
    implementation: SessionStoragePendingConsentLinkGatewayImpl,
    dependencies: []
});
