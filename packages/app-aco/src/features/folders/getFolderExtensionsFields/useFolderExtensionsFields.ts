import { useState } from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import type { CmsModelField } from "@webiny/app-headless-cms-common/types/index.js";
import { GetFolderExtensionsFieldsFeature } from "./feature.js";

export const useFolderExtensionsFields = () => {
    const { useCase } = useFeature(GetFolderExtensionsFieldsFeature);
    const [fields, setFields] = useState<CmsModelField[]>([]);

    useEffect(() => {
        useCase.execute().then(result => {
            // Without the folder model there are no extension fields to show.
            if (result.isFail()) {
                return;
            }
            setFields(result.value);
        });
    }, []);

    return { fields };
};
