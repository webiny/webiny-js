import type { ReviewContentTypeOption } from "./IReviewContentTypeFilter.js";

export interface ReviewContentTypesVm {
    loading: boolean;
    namespaces: string[];
    options: ReviewContentTypeOption[];
}

export interface IReviewContentTypesSource {
    readonly vm: ReviewContentTypesVm;
    init(): Promise<void>;
}
