import React from "react";
import { useRegisterFeaturesOnce } from "~/components/useRegisterFeaturesOnce.js";
import { ExclusionsPagePresenterFeature } from "~/settings/presentation/exclusionsPage/feature.js";
import { ExclusionDialogPresenterFeature } from "~/settings/presentation/exclusionDialog/feature.js";
import { RemoveExclusionDialogPresenterFeature } from "~/settings/presentation/removeDialog/feature.js";
import { ExclusionsPage } from "~/settings/presentation/exclusionsPage/components/ExclusionsPage.js";

const features = [
    ExclusionsPagePresenterFeature,
    ExclusionDialogPresenterFeature,
    RemoveExclusionDialogPresenterFeature
];

// The screen behind the lazy chunk; it registers the exclusions features before the page resolves them.
const ExclusionsScreen = () => {
    useRegisterFeaturesOnce(features);

    return <ExclusionsPage />;
};

export default ExclusionsScreen;
