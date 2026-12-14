import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { PreviewSettingGateway } from "./abstractions.js";
import { PreviewSettingRepository as RepositoryAbstraction } from "./abstractions.js";

class PreviewSettingRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: PreviewSettingGateway.Interface) {}

    async execute(
        key: string,
        value: string,
        context: Record<string, unknown>
    ): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(key, value, context);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const PreviewSettingRepository = RepositoryAbstraction.createImplementation({
    implementation: PreviewSettingRepositoryImpl,
    dependencies: [PreviewSettingGateway]
});
