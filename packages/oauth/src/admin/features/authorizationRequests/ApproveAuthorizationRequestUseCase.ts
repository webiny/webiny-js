import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { AuthorizationDecisionDto } from "~/admin/domain/types.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";
import { ApproveAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";
import { AuthorizationRequestGateway } from "./abstractions.js";

class ApproveAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private gateway: AuthorizationRequestGateway.Interface,
        private location: BrowserLocationGateway.Interface
    ) {}

    async execute(id: string, tenants: string[]): UseCaseAbstraction.Return {
        let decision: AuthorizationDecisionDto;
        try {
            decision = await this.gateway.approve(id, tenants);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.location.leaveTo(decision.redirectUrl);
        return Result.ok(decision);
    }
}

export const ApproveAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: ApproveAuthorizationRequestUseCaseImpl,
    dependencies: [AuthorizationRequestGateway, BrowserLocationGateway]
});
