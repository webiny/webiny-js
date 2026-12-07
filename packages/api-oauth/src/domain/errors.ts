import { BaseError } from "@webiny/feature/api";

export class OAuthPersistenceError extends BaseError<{ modelId: string }> {
    override readonly code = "OAuth/Record/PersistenceError" as const;

    constructor(modelId: string, error: Error | { message: string }) {
        super({
            message: error.message,
            data: { modelId }
        });
    }
}

export class InvalidSigningKeyError extends BaseError {
    override readonly code = "OAuth/SigningKey/Invalid" as const;

    constructor(reason: string) {
        super({
            message: `The OAuth signing key is not valid: ${reason}`
        });
    }
}

export class IssuerUnknownError extends BaseError {
    override readonly code = "OAuth/Issuer/Unknown" as const;

    constructor() {
        super({
            message:
                "The API doesn't know its public URL, so it can't name itself as the OAuth issuer."
        });
    }
}
