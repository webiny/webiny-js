import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import {
    GetLayoutPreviewPageUseCase as UseCaseAbstraction,
    LayoutPreviewPagesGateway
} from "./abstractions.js";

class GetLayoutPreviewPageUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: LayoutPreviewPagesGateway.Interface) {}

    async execute(pageId: string): UseCaseAbstraction.Return {
        try {
            const page = await this.gateway.getPage(pageId);
            if (!page) {
                return Result.fail(new PageNotFoundError(pageId));
            }
            return Result.ok(page);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const GetLayoutPreviewPageUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetLayoutPreviewPageUseCaseImpl,
    dependencies: [LayoutPreviewPagesGateway]
});
