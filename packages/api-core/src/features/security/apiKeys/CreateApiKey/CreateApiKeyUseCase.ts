import { mdbid } from "@webiny/utils";
import { Result } from "@webiny/feature/api";
import { EventPublisher } from "~/features/eventPublisher/index.js";
import { CreateApiKeyUseCase as CreateApiKeyUseCaseAbstraction } from "./abstractions.js";
import { ApiKeysRepository } from "../shared/abstractions.js";
import { IdentityContext } from "../../IdentityContext/abstractions.js";
import { hasFullAccessOrNoAuthorization } from "../../utils/canGrantPermissions.js";
import { createApiKeyInputSchema } from "../shared/schemas.js";
import { ApiKeyBeforeCreateEvent } from "./events.js";
import { ApiKeyAfterCreateEvent } from "./events.js";
import type { ApiKey } from "../shared/types.js";
import type { CreateApiKeyInput } from "../shared/types.js";
import type { ApiKeyPermission } from "~/types/security.js";
import { generateToken } from "../shared/generateToken.js";
import { ApiKeyValidationError } from "../shared/errors.js";
import { ApiKeyNotAuthorizedError } from "../shared/errors.js";
import { descriptionOnCreate } from "../../shared/description.js";

class CreateApiKeyUseCaseImpl implements CreateApiKeyUseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private eventPublisher: EventPublisher.Interface,
        private repository: ApiKeysRepository.Interface
    ) {}

    async execute(
        input: CreateApiKeyInput
    ): Promise<Result<ApiKey, CreateApiKeyUseCaseAbstraction.Error>> {
        const hasPermission =
            await this.identityContext.getPermission<ApiKeyPermission>("security.apiKey");

        if (!hasPermission) {
            return Result.fail(new ApiKeyNotAuthorizedError());
        }

        // Security: an API key can carry any permission, so only full access may write one.
        if (!(await hasFullAccessOrNoAuthorization(this.identityContext))) {
            return Result.fail(new ApiKeyNotAuthorizedError());
        }

        const validation = createApiKeyInputSchema.safeParse(input);
        if (!validation.success) {
            return Result.fail(new ApiKeyValidationError(validation.error.issues[0].message));
        }

        const token = generateToken();
        const identity = this.identityContext.getIdentity();
        const data = validation.data;

        // Normalised up front so that null reaches neither the entity nor the published events.
        const createInput: CreateApiKeyInput = {
            ...data,
            description: descriptionOnCreate(data.description)
        };

        const apiKey: ApiKey = {
            id: mdbid(),
            name: createInput.name,
            slug: createInput.slug,
            description: descriptionOnCreate(createInput.description),
            token,
            permissions: createInput.permissions,
            createdOn: new Date().toISOString(),
            createdBy: {
                id: identity.id,
                displayName: identity.displayName,
                type: identity.type
            }
        };

        await this.eventPublisher.publish(
            new ApiKeyBeforeCreateEvent({ apiKey, input: createInput })
        );

        const result = await this.repository.create(apiKey);

        if (result.isFail()) {
            return Result.fail(result.error);
        }

        await this.eventPublisher.publish(
            new ApiKeyAfterCreateEvent({ apiKey, input: createInput })
        );

        return Result.ok(apiKey);
    }
}

export const CreateApiKeyUseCase = CreateApiKeyUseCaseAbstraction.createImplementation({
    implementation: CreateApiKeyUseCaseImpl,
    dependencies: [IdentityContext, EventPublisher, ApiKeysRepository]
});
