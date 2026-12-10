import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Input } from "@webiny/admin-ui";
import { DisabledWithReason } from "../../MenuList/components/DisabledWithReason.js";
import type { MenuSettingsPresenter } from "../MenuSettings/abstractions.js";

// 7e Decisions 11 and 13; the note is a placeholder.
const IDENTIFIER_LABEL = "Identifier";
const LOCKED_NOTE =
    "Locked since the first build, so website code that loads this menu keeps working.";
const DUPLICATE_TEXT = "Duplicate as new menu";

export interface MenuSettingsLockedIdentifierProps {
    presenter: MenuSettingsPresenter.Interface;
}

/** The identifier after the first build, with its "Duplicate as new menu" link (Decision 13). */
export const MenuSettingsLockedIdentifier = observer(
    ({ presenter }: MenuSettingsLockedIdentifierProps) => {
        const identifier = presenter.vm.identifier;
        const reason = identifier.duplicateDisabledReason;
        const link = (
            <Button
                variant={"link"}
                text={DUPLICATE_TEXT}
                disabled={reason !== null}
                onClick={() => presenter.openDuplicate()}
            />
        );
        return (
            <div className={"flex flex-col gap-sm"}>
                <Input
                    variant={"secondary"}
                    label={IDENTIFIER_LABEL}
                    note={LOCKED_NOTE}
                    value={identifier.value}
                    readOnly
                />
                <div>
                    {reason ? (
                        <DisabledWithReason reason={reason}>{link}</DisabledWithReason>
                    ) : (
                        link
                    )}
                </div>
            </div>
        );
    }
);
