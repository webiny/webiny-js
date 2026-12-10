import React from "react";
import { observer } from "mobx-react-lite";
import { Alert, Button } from "@webiny/admin-ui";
import { IdentifierField } from "../../IdentifierCheck/components/IdentifierField.js";
import type { MenuSettingsPresenter } from "../MenuSettings/abstractions.js";

// 7e Decision 13; the description is the 7d text.
const IDENTIFIER_LABEL = "Identifier";
const IDENTIFIER_DESCRIPTION = "The website loads this menu by its identifier.";
const CHANGE_IDENTIFIER_TEXT = "Change identifier";

export interface MenuSettingsEditableIdentifierProps {
    presenter: MenuSettingsPresenter.Interface;
}

/** The identifier of an unbuilt original: written at once, outside the editor's Save (Decision 13). */
export const MenuSettingsEditableIdentifier = observer(
    ({ presenter }: MenuSettingsEditableIdentifierProps) => {
        const identifier = presenter.vm.identifier;
        const checkError = identifier.state.kind === "error" ? identifier.state.message : null;
        const alert = identifier.error ?? checkError;
        return (
            <div className={"flex flex-col gap-sm"}>
                <IdentifierField
                    label={IDENTIFIER_LABEL}
                    description={IDENTIFIER_DESCRIPTION}
                    value={identifier.value}
                    state={identifier.state}
                    disabled={identifier.readOnly || identifier.changing}
                    onChange={value => presenter.setIdentifier(value)}
                    onEnter={() => void presenter.changeIdentifier()}
                />
                <div>
                    <Button
                        variant={"secondary"}
                        text={CHANGE_IDENTIFIER_TEXT}
                        disabled={!identifier.canChange}
                        onClick={() => void presenter.changeIdentifier()}
                    />
                </div>
                {alert ? (
                    <Alert type={"danger"} variant={"subtle"}>
                        {alert}
                    </Alert>
                ) : null}
            </div>
        );
    }
);
