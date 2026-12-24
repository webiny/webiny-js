import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { IdentifierField } from "~/admin/presentation/IdentifierCheck/components/IdentifierField.js";
import type { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/abstractions.js";

const IDENTIFIER_LABEL = "Identifier";
const IDENTIFIER_DESCRIPTION = "The website loads this menu by its identifier.";
const CHANGE_IDENTIFIER_TEXT = "Change identifier";

export interface MenuSettingsEditableIdentifierProps {
    presenter: MenuSettingsPresenter.Interface;
}

export const MenuSettingsEditableIdentifier = createReactiveComponent(
    ({ presenter }: MenuSettingsEditableIdentifierProps) => {
        const identifier = presenter.vm.identifier;
        return (
            <div className={"flex flex-col gap-sm"}>
                <IdentifierField
                    label={IDENTIFIER_LABEL}
                    description={IDENTIFIER_DESCRIPTION}
                    value={identifier.value}
                    feedback={identifier.feedback}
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
                {identifier.alert ? (
                    <Alert type={"danger"} variant={"subtle"}>
                        {identifier.alert}
                    </Alert>
                ) : null}
            </div>
        );
    }
);
