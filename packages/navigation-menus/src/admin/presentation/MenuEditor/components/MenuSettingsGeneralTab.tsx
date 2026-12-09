import React from "react";
import { observer } from "mobx-react-lite";
import { Input } from "@webiny/admin-ui";
import type { MenuSettingsPresenter } from "../MenuSettings/abstractions.js";

// Decision 9 (labels) and Decision 16 (placeholder description).
const TITLE_LABEL = "Menu title";
const TITLE_MAX_LENGTH = 200;
const IDENTIFIER_LABEL = "Identifier";
const IDENTIFIER_DESCRIPTION = "The website loads this menu by its identifier.";

export interface MenuSettingsGeneralTabProps {
    presenter: MenuSettingsPresenter.Interface;
}

/** The drawer's General tab: the menu title and the read-only identifier (Decision 16). */
export const MenuSettingsGeneralTab = observer(({ presenter }: MenuSettingsGeneralTabProps) => {
    const { vm } = presenter;
    const validation = vm.titleError ? { isValid: false, message: vm.titleError } : undefined;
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
            <Input
                variant={"secondary"}
                label={IDENTIFIER_LABEL}
                description={IDENTIFIER_DESCRIPTION}
                value={vm.identifier}
                readOnly
            />
        </div>
    );
});
