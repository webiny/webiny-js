import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    PreviewSettingGateway,
    PreviewSettingRepository as RepositoryAbstraction
} from "./abstractions.js";

class PreviewSettingRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: PreviewSettingGateway.Interface) {}

    async execute(
        key: string,
        value: string,
        context: Record<string, unknown>
    ): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(key, value, context));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const PreviewSettingRepository = RepositoryAbstraction.createImplementation({
    implementation: PreviewSettingRepositoryImpl,
    dependencies: [PreviewSettingGateway]
});
