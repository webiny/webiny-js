import React from "react";
import { useRegisterFeaturesOnce } from "~/admin/components/useRegisterFeaturesOnce.js";
import { ExclusionsPagePresenterFeature } from "~/admin/settings/presentation/exclusionsPage/feature.js";
import { ExclusionDialogPresenterFeature } from "~/admin/settings/presentation/exclusionDialog/feature.js";
import { RemoveExclusionDialogPresenterFeature } from "~/admin/settings/presentation/removeDialog/feature.js";
import { ExclusionsPage } from "~/admin/settings/presentation/exclusionsPage/components/ExclusionsPage.js";

const features = [
    ExclusionsPagePresenterFeature,
    ExclusionDialogPresenterFeature,
    RemoveExclusionDialogPresenterFeature
];

const ExclusionsScreen = () => {
    useRegisterFeaturesOnce(features);

    return <ExclusionsPage />;
};

export default ExclusionsScreen;
