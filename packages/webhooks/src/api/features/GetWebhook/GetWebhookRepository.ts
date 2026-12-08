import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { WebhookTransformer } from "~/api/features/Transformers/abstractions/WebhookTransformer.js";
import { GetWebhookRepository as RepositoryAbstraction } from "./abstractions.js";
import { WebhookNotFoundError } from "~/api/domain/errors.js";
import { WebhookModelNotFoundError } from "~/api/domain/errors.js";
import { WebhookPersistenceError } from "~/api/domain/errors.js";
import { WEBHOOK_MODEL_ID } from "~/api/domain/constants.js";
import type { Webhook } from "~/api/domain/Webhook.js";
import type { WebhookCmsEntryValues } from "~/api/domain/Webhook.js";

class GetWebhookRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly transformer: WebhookTransformer.Interface
    ) {}

    async execute(id: string): Promise<Result<Webhook, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(WEBHOOK_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(new WebhookModelNotFoundError(WEBHOOK_MODEL_ID));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<WebhookCmsEntryValues>(
                    modelResult.value,
                    { id }
                );

            if (entryResult.isFail()) {
                return Result.fail(new WebhookNotFoundError(id));
            }

            const webhook = this.transformer.fromStorage(entryResult.value);

            return Result.ok(webhook);
        } catch (error) {
            return Result.fail(WebhookPersistenceError.from(error));
        }
    }
}

export const GetWebhookRepository = RepositoryAbstraction.createImplementation({
    implementation: GetWebhookRepositoryImpl,
    dependencies: [GetModelRepository, GetLatestRevisionByEntryIdRepository, WebhookTransformer]
});
