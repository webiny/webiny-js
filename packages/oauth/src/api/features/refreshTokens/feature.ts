import { createFeature } from "@webiny/feature/api";
import { RefreshTokenModelProvider } from "./shared/RefreshTokenModelProvider.js";
import { CreateRefreshTokenFeature } from "./createRefreshToken/feature.js";
import { GetRefreshTokenFeature } from "./getRefreshToken/feature.js";
import { ClaimRefreshTokenRotationFeature } from "./claimRefreshTokenRotation/feature.js";
import { ReleaseRefreshTokenRotationFeature } from "./releaseRefreshTokenRotation/feature.js";
import { DeleteRefreshTokenFeature } from "./deleteRefreshToken/feature.js";
import { DeleteGrantRefreshTokensFeature } from "./deleteGrantRefreshTokens/feature.js";
import { ListGrantsLastUseFeature } from "./listGrantsLastUse/feature.js";

/**
 * Refresh tokens, stored under the hash of the token. Every operation reads and writes them in the
 * root tenant.
 */
export const RefreshTokensFeature = createFeature({
    name: "OAuth/RefreshTokens",
    register(container) {
        container.register(RefreshTokenModelProvider).inSingletonScope();
        CreateRefreshTokenFeature.register(container);
        GetRefreshTokenFeature.register(container);
        ClaimRefreshTokenRotationFeature.register(container);
        ReleaseRefreshTokenRotationFeature.register(container);
        DeleteRefreshTokenFeature.register(container);
        DeleteGrantRefreshTokensFeature.register(container);
        ListGrantsLastUseFeature.register(container);
    }
});
