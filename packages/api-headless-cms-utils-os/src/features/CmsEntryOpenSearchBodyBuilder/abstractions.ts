import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryListParams } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import type { PrimitiveValue } from "@webiny/api-opensearch/types.js";
import type { SearchBody } from "@webiny/api-opensearch/types.js";

export interface ICmsEntryOpenSearchBodyBuilderParams {
    model: CmsModel;
    /**
     * Whether the model's index is shared between tenants, from CmsModelOpenSearchIndexProvider.
     */
    shared: boolean;
    params: Omit<CmsEntryListParams, "where" | "after"> & {
        where: CmsEntryListWhere;
        after?: PrimitiveValue[];
    };
}

export interface ICmsEntryOpenSearchBodyBuilder {
    build(params: ICmsEntryOpenSearchBodyBuilderParams): SearchBody;
}

export const CmsEntryOpenSearchBodyBuilder = createAbstraction<ICmsEntryOpenSearchBodyBuilder>(
    "Cms/Entry/OpenSearch/BodyBuilder"
);

export namespace CmsEntryOpenSearchBodyBuilder {
    export type Interface = ICmsEntryOpenSearchBodyBuilder;
    export type Params = ICmsEntryOpenSearchBodyBuilderParams;
}
