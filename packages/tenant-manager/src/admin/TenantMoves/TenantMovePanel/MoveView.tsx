import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantMovePanelPresenter } from "../abstractions.js";
import { MoveCatchUp } from "./MoveCatchUp.js";
import { MoveCopy } from "./MoveCopy.js";
import { MoveNotice } from "./MoveNotice.js";
import { MoveOutcome } from "./MoveOutcome.js";
import { MoveSteps } from "./MoveSteps.js";

interface MoveViewProps {
    presenter: TenantMovePanelPresenter.Interface;
}

export const MoveView = createReactiveComponent(function MoveView({ presenter }: MoveViewProps) {
    const move = presenter.vm.move;

    if (!move) {
        return null;
    }

    return (
        <>
            <MoveOutcome presenter={presenter} />
            <MoveSteps presenter={presenter} />
            <MoveCatchUp presenter={presenter} />
            {move.notices.map(notice => (
                <MoveNotice key={notice.id} notice={notice} />
            ))}
            <MoveCopy presenter={presenter} />
        </>
    );
});
