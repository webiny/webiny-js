import { createImplementation } from "@webiny/di";
import { PageModelFactory as FactoryAbstraction } from "./abstractions.js";
import { PageCmsModelBuilder } from "./abstractions.js";
import { type IPage } from "./abstractions.js";
import type { ModelClass } from "~/models/base/ModelBuilder.js";
import type { PrivateCmsModel } from "~/models/cms/types.js";

class PageModelFactoryImpl implements FactoryAbstraction.Interface {
    private modelClass: ModelClass<IPage> | undefined;
    private cmsModel: PrivateCmsModel<IPage> | undefined;

    constructor(private cmsModelBuilder: PageCmsModelBuilder.Interface) {}

    async create(data: FactoryAbstraction.CreateInput): Promise<IPage> {
        if (this.modelClass) {
            return this.modelClass.create(data);
        }

        // Build the CMS model configuration
        const builder = await this.cmsModelBuilder.buildCmsModel();

        // Build the final model
        this.cmsModel = builder.build();
        this.modelClass = this.cmsModel.Model;

        return this.modelClass.create(data);
    }

    // Optional: expose the CMS model metadata
    getCmsModel(): PrivateCmsModel<IPage> | undefined {
        return this.cmsModel;
    }
}

export const PageModelFactory = createImplementation({
    abstraction: FactoryAbstraction,
    implementation: PageModelFactoryImpl,
    dependencies: [PageCmsModelBuilder]
});
