import { Result } from "@webiny/feature/api";
import { DeleteVariantUseCase as UseCaseAbstraction } from "./abstractions/DeleteVariantUseCase.js";
import { DeleteVariantRepository } from "./abstractions/DeleteVariantRepository.js";
import { GetVariantByIdRepository } from "~/features/variants/GetVariantById/abstractions/GetVariantByIdRepository.js";
import { WbPermissions } from "~/features/permissions/abstractions.js";
import { VariantNotAuthorizedError } from "~/domain/variant/errors.js";

class DeleteVariantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private permissions: WbPermissions.Interface,
        private getVariantById: GetVariantByIdRepository.Interface,
        private repository: DeleteVariantRepository.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const hasPermission = await this.permissions.canDelete("page");
        if (!hasPermission) {
            return Result.fail(new VariantNotAuthorizedError());
        }

        const variantResult = await this.getVariantById.execute(params.id);
        if (variantResult.isFail()) {
            return Result.fail(variantResult.error);
        }

        const canDeleteVariant = await this.permissions.canDelete("page", variantResult.value);
        if (!canDeleteVariant) {
            return Result.fail(new VariantNotAuthorizedError());
        }

        return this.repository.execute(params);
    }
}

export const DeleteVariantUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteVariantUseCaseImpl,
    dependencies: [WbPermissions, GetVariantByIdRepository, DeleteVariantRepository]
});
