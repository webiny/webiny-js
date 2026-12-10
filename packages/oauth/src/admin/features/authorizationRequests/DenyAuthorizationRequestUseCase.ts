import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { AuthorizationDecisionDto } from "~/admin/domain/types.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";
import { DenyAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";
import { AuthorizationRequestGateway } from "./abstractions.js";

class DenyAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private gateway: AuthorizationRequestGateway.Interface,
        private location: BrowserLocationGateway.Interface
    ) {}

    async execute(id: string): UseCaseAbstraction.Return {
        let decision: AuthorizationDecisionDto;
        try {
            decision = await this.gateway.deny(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        // The client is waiting on its loopback address: it stops with `access_denied`.
        this.location.leaveTo(decision.redirectUrl);
        return Result.ok(decision);
    }
}

export const DenyAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: DenyAuthorizationRequestUseCaseImpl,
    dependencies: [AuthorizationRequestGateway, BrowserLocationGateway]
});
