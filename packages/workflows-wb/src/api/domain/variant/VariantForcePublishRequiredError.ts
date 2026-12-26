import { BaseError } from "@webiny/feature/api";

export class VariantForcePublishRequiredError extends BaseError {
    override readonly code = "Workflows/Variant/NotAuthorized" as const;

    constructor() {
        super({
            message:
                "A pages workflow is active: only someone who may force publish pages can mark a variant ready or change a ready variant."
        });
    }
}
