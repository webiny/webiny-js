import { useFeature } from "@webiny/app";
import { PreviewPanesFeature } from "./feature.js";

export function usePreviewPanesPresenter() {
    return useFeature(PreviewPanesFeature).presenter;
}
