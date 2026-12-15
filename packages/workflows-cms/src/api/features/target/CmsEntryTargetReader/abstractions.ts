import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsGroup } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";

export interface CmsEntryTargetReadParams {
    model: string;
    targetRevisionId: string;
}

export interface CmsEntryTargetsReadParams {
    model: string;
    targetRevisionIds: string[];
}

export interface CmsEntryTarget {
    model: CmsModel;
    group: CmsGroup;
    entry: CmsEntry;
}

export interface ICmsEntryTargetReader {
    read(params: CmsEntryTargetReadParams): Promise<CmsEntryTarget | null>;
    readMany(params: CmsEntryTargetsReadParams): Promise<CmsEntryTarget[]>;
}

export const CmsEntryTargetReader =
    createAbstraction<ICmsEntryTargetReader>("CmsEntryTargetReader");

export namespace CmsEntryTargetReader {
    export type Interface = ICmsEntryTargetReader;
    export type Params = CmsEntryTargetReadParams;
    export type ManyParams = CmsEntryTargetsReadParams;
    export type Target = CmsEntryTarget;
}
