import React from "react";
import { RegisterFeature } from "webiny/admin";
import { PublishValidationFeature } from "./features/publishValidation/feature.js";

export default () => {
    return <RegisterFeature feature={PublishValidationFeature} />;
};
