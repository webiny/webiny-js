import type { Grant } from "~/api/domain/Grant.js";
import { VerifiedGrant } from "./abstractions.js";

class RequestVerifiedGrantImpl implements VerifiedGrant.Interface {
    private grant: Grant | null = null;

    set(grant: Grant): void {
        this.grant = grant;
    }

    get(grantId: string): Grant | null {
        if (this.grant?.id !== grantId) {
            return null;
        }
        return this.grant;
    }
}

export const RequestVerifiedGrant = VerifiedGrant.createImplementation({
    implementation: RequestVerifiedGrantImpl,
    dependencies: []
});
