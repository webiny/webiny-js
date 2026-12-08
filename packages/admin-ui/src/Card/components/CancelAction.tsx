import * as React from "react";
import { makeDecoratable } from "~/utils.js";
import { Button } from "~/Button/index.js";
import { ButtonProps } from "~/Button/index.js";
import { useCardProps } from "./CardPropsProvider.js";

const CancelActionBase = (props: ButtonProps) => {
    const { actionsSize } = useCardProps();

    return <Button text={"Cancel"} {...props} variant="secondary" size={actionsSize} />;
};
export const CancelAction = makeDecoratable("CancelAction", CancelActionBase);
