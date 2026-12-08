import { Result } from "@webiny/feature/api";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { GetFileContentsByIdUseCase } from "@webiny/api-file-manager/features/file/GetFileContentsById/abstractions.js";
import { PrepareImageEnrichmentUseCase as UseCaseAbstraction } from "./abstractions.js";
import { type IPreparedImageEnrichment } from "./abstractions.js";
import { AiCapabilityDisabledError } from "~/api/features/Capabilities/index.js";
import { ResolveAiCapabilityUseCase } from "~/api/features/Capabilities/index.js";
import { withAdditionalInstructions } from "~/api/features/Capabilities/index.js";
import { FM_IMAGE_ENRICHMENT_CAPABILITY } from "./capability.js";
import { EnrichmentCapabilityDisabledError } from "./errors.js";
import { EnrichmentFileContentsError } from "./errors.js";
import { EnrichmentFileNotFoundError } from "./errors.js";
import { EnrichmentNoProviderError } from "./errors.js";
import { EnrichmentNotAnImageError } from "./errors.js";
import type { ImageEnrichmentError } from "./errors.js";

class PrepareImageEnrichmentUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private getFile: GetFileUseCase.Interface,
        private getFileContents: GetFileContentsByIdUseCase.Interface,
        private resolveCapability: ResolveAiCapabilityUseCase.Interface
    ) {}

    async execute(fileId: string): Promise<Result<IPreparedImageEnrichment, ImageEnrichmentError>> {
        const fileResult = await this.getFile.execute(fileId);
        if (fileResult.isFail()) {
            return Result.fail(new EnrichmentFileNotFoundError(fileId));
        }

        const file = fileResult.value;

        if (!file.type.startsWith("image/")) {
            return Result.fail(new EnrichmentNotAnImageError(file.type));
        }

        /*
         * Resolved before the download, not after. Switched off is now a quiet, normal outcome, so
         * checking it last would pull the whole image from storage on every upload only to throw it
         * away, with nothing in the logs to show for it.
         */
        const resolved = await this.resolveCapability.execute(FM_IMAGE_ENRICHMENT_CAPABILITY);
        if (resolved.isFail()) {
            /*
             * Switched off is a decision, not a missing model, so it must not become the error
             * that callers treat as a misconfiguration.
             */
            if (resolved.error instanceof AiCapabilityDisabledError) {
                return Result.fail(new EnrichmentCapabilityDisabledError(resolved.error.message));
            }
            return Result.fail(new EnrichmentNoProviderError(resolved.error.message));
        }

        const capability = resolved.value;

        // Read the image bytes and send them to the AI as base64, NOT a URL. A URL forces the
        // provider to fetch the file — which fails for private/access-controlled files, leaks the
        // domain, and can't reach a non-public origin (e.g. local dev). base64 is a portable standard
        // that works on every setup. (Also resolves the AI-SDK "image part" deprecation.)
        const contentsResult = await this.getFileContents.execute(fileId);
        if (contentsResult.isFail()) {
            return Result.fail(new EnrichmentFileContentsError(contentsResult.error.message));
        }

        return Result.ok({
            fileId: file.id,
            imageBase64: contentsResult.value.buffer.toString("base64"),
            imageMediaType: contentsResult.value.contentType,
            model: capability.model,
            prompt: withAdditionalInstructions(capability),
            connection: capability.connection
        });
    }
}

export const PrepareImageEnrichmentUseCase = UseCaseAbstraction.createImplementation({
    implementation: PrepareImageEnrichmentUseCaseImpl,
    dependencies: [GetFileUseCase, GetFileContentsByIdUseCase, ResolveAiCapabilityUseCase]
});
