import { DomainError, Result } from "@webiny/feature/admin";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions.js";
import { SettingKeySegments as Abstraction } from "@webiny/navigation-menus/admin/features/SettingKeySegments/abstractions.js";
import { parseModelListDescription } from "~/admin/domain/parseModelListDescription.js";

const NODE_TYPE = "cmsModel";

class CmsModelSegmentsImpl implements Abstraction.Interface {
    readonly prefix = "cms.models";
    // Placeholder wording (7d Decision 14).
    readonly label = "Per model";
    readonly loadErrorText = "Couldn't load the models.";
    // A34: the defaults have no model to preview with.
    readonly defaultsNote = "Each model that uses this shows its own preview.";

    constructor(private readonly describeNodeType: DescribeNodeTypeUseCase.Interface) {}

    async list(): Abstraction.Return {
        const result = await this.describeNodeType.execute(NODE_TYPE);
        if (result.isFail()) {
            return Result.fail(DomainError.from(result.error));
        }
        const { models } = parseModelListDescription(result.value);
        return Result.ok(models.map(model => ({ value: model.modelId, label: model.name })));
    }
}

export const CmsModelSegments = Abstraction.createImplementation({
    implementation: CmsModelSegmentsImpl,
    dependencies: [DescribeNodeTypeUseCase]
});
