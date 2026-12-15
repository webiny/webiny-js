import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";

export interface WbPageTargetReadParams {
    model: string;
    targetRevisionId: string;
}

export interface WbPageTargetsReadParams {
    model: string;
    targetRevisionIds: string[];
}

export interface WbPageTarget {
    model: CmsModel;
    page: WbPage;
}

export interface IWbPageTargetReader {
    read(params: WbPageTargetReadParams): Promise<WbPageTarget | null>;
    readMany(params: WbPageTargetsReadParams): Promise<WbPageTarget[]>;
}

export const WbPageTargetReader = createAbstraction<IWbPageTargetReader>("WbPageTargetReader");

export namespace WbPageTargetReader {
    export type Interface = IWbPageTargetReader;
    export type Params = WbPageTargetReadParams;
    export type ManyParams = WbPageTargetsReadParams;
    export type Target = WbPageTarget;
}
