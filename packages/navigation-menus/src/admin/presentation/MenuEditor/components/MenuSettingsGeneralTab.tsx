import React from "react";
import { observer } from "mobx-react-lite";
import { Input } from "@webiny/admin-ui";
import type { MenuSettingsPresenter } from "../MenuSettings/abstractions.js";
import { MenuSettingsEditableIdentifier } from "./MenuSettingsEditableIdentifier.js";
import { MenuSettingsLockedIdentifier } from "./MenuSettingsLockedIdentifier.js";

// Decision 9 (labels); 7e Decision 13 (placeholder description).
const TITLE_LABEL = "Menu title";
const TITLE_MAX_LENGTH = 200;
const IDENTIFIER_LABEL = "Identifier";
const COPY_DESCRIPTION = "Copies use the original's identifier.";

export interface MenuSettingsGeneralTabProps {
    presenter: MenuSettingsPresenter.Interface;
}

/** The drawer's General tab: the menu title and the identifier by its mode (7e Decision 13). */
export const MenuSettingsGeneralTab = observer(({ presenter }: MenuSettingsGeneralTabProps) => {
    const { vm } = presenter;
    const validation = vm.titleError ? { isValid: false, message: vm.titleError } : undefined;
    const mode = vm.identifier.mode;
    return (
        <div className={"flex flex-col gap-md"}>
            <Input
                label={TITLE_LABEL}
                required
                maxLength={TITLE_MAX_LENGTH}
                value={vm.title}
                validation={validation}
                disabled={vm.readOnly}
                onChange={value => presenter.setTitle(value)}
            />
            {mode === "editable" ? <MenuSettingsEditableIdentifier presenter={presenter} /> : null}
            {mode === "locked" ? <MenuSettingsLockedIdentifier presenter={presenter} /> : null}
            {mode === "copy" ? (
                <Input
                    variant={"secondary"}
                    label={IDENTIFIER_LABEL}
                    description={COPY_DESCRIPTION}
                    value={vm.identifier.value}
                    readOnly
                />
            ) : null}
        </div>
    );
});
