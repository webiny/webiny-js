import { Result } from "@webiny/feature/api";
import { WhoamiUseCase as Abstraction } from "./abstractions.js";
import { WebinyApi } from "~/features/api/abstractions.js";
import { ProfileRepository } from "~/features/profiles/abstractions.js";
import { ProfileSelector } from "~/features/profiles/abstractions.js";
import { AccessTokenProvider } from "~/features/tokens/abstractions.js";
import { LoginRequiredError } from "~/domain/errors.js";
import { TokenRejectedError } from "~/domain/errors.js";

class WhoamiUseCaseImpl implements Abstraction.Interface {
    constructor(
        private selector: ProfileSelector.Interface,
        private tokens: AccessTokenProvider.Interface,
        private api: WebinyApi.Interface,
        private profiles: ProfileRepository.Interface
    ) {}

    async execute(explicit: string | undefined) {
        const profile = await this.selector.select(explicit);
        if (profile.isFail()) {
            return Result.fail(profile.error);
        }

        const token = await this.tokens.get(profile.value);
        if (token.isFail()) {
            return Result.fail(token.error);
        }

        const session = await this.api.getCurrentSession({
            apiUrl: profile.value.apiUrl,
            tenant: profile.value.tenant.id,
            accessToken: token.value
        });
        if (session.isFail()) {
            if (session.error instanceof TokenRejectedError) {
                return Result.fail(
                    new LoginRequiredError({
                        reason: "The API no longer accepts this login: it was revoked or it expired.",
                        loginCommand: profile.value.loginInstruction().toString(),
                        profile: profile.value.name.toString()
                    })
                );
            }
            return Result.fail(session.error);
        }

        const updated = profile.value.withSession(session.value);
        await this.profiles.save(updated);

        return Result.ok({
            profile: updated.name.toString(),
            apiUrl: updated.apiUrl.toString(),
            ...session.value.toJSON()
        });
    }
}

export const WhoamiUseCase = Abstraction.createImplementation({
    implementation: WhoamiUseCaseImpl,
    dependencies: [ProfileSelector, AccessTokenProvider, WebinyApi, ProfileRepository]
});
