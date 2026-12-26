import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { PendingConsentLinkNotFoundError } from "~/admin/domain/errors.js";
import { PendingConsentLink } from "~/admin/domain/PendingConsentLink.js";
import { SignInLinkPathRegistry } from "~/admin/features/signInLinks/abstractions.js";
import { PendingConsentLinkRepository as RepositoryAbstraction } from "./abstractions.js";
import { PendingConsentLinkGateway } from "./abstractions.js";

class PendingConsentLinkRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: PendingConsentLinkGateway.Interface,
        private registry: SignInLinkPathRegistry.Interface
    ) {}

    save(link: PendingConsentLink): Result<void, DomainError> {
        try {
            this.gateway.write(link.toStored());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        return Result.ok();
    }

    load(now: number): Result<PendingConsentLink, RepositoryAbstraction.Error> {
        let stored: string | null;
        try {
            stored = this.gateway.read();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const paths = this.registry.list();
        const pending = PendingConsentLink.fromStored(stored, paths);
        if (!pending || !pending.isFresh(now)) {
            return Result.fail(new PendingConsentLinkNotFoundError());
        }
        return Result.ok(pending);
    }

    remove(): Result<void, DomainError> {
        try {
            this.gateway.remove();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        return Result.ok();
    }
}

export const PendingConsentLinkRepository = RepositoryAbstraction.createImplementation({
    implementation: PendingConsentLinkRepositoryImpl,
    dependencies: [PendingConsentLinkGateway, SignInLinkPathRegistry]
});
