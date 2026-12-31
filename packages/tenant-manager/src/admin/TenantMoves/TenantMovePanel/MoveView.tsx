import React from "react";
import type { TenantMovePanelPresenter } from "../abstractions.js";
import { MoveCatchUp } from "./MoveCatchUp.js";
import { MoveCopy } from "./MoveCopy.js";
import { MoveNotice } from "./MoveNotice.js";
import { MoveOutcome } from "./MoveOutcome.js";
import { MoveSteps } from "./MoveSteps.js";

interface MoveViewProps {
    move: TenantMovePanelPresenter.Move;
}

export const MoveView = ({ move }: MoveViewProps) => {
    return (
        <>
            <MoveOutcome move={move} />
            <MoveSteps steps={move.steps} />
            {move.catchUp ? <MoveCatchUp catchUp={move.catchUp} /> : null}
            {move.notices.map(notice => (
                <MoveNotice key={notice.id} notice={notice} />
            ))}
            {move.copy ? <MoveCopy copy={move.copy} /> : null}
        </>
    );
};
