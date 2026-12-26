import { useFeature } from "@webiny/app";
import { EntrySidebarFeature } from "./feature.js";

/**
 * The entry editor's sidebar, to open and close its panels from anywhere in the editor, like a
 * field's comment button opening the comments panel.
 */
export const useEntrySidebar = () => {
    const { presenter } = useFeature(EntrySidebarFeature);
    return presenter;
};
