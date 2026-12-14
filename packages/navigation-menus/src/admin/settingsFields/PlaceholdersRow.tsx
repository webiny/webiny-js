import React from "react";
import { Button } from "@webiny/admin-ui";
import { DropdownMenu } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import type { UrlTemplateInputVm } from "~/admin/presentation/UrlTemplateInput/abstractions.js";
import { PlaceholderToken } from "~/admin/presentation/UrlTemplateInput/PlaceholderToken.js";

const INSERT_TEXT = "Insert";
const ALL_TEXT = "All";

export interface PlaceholdersRowProps {
    vm: UrlTemplateInputVm;
    rowRef: React.RefObject<HTMLDivElement | null>;
    onMouseDown(event: React.MouseEvent<HTMLDivElement>): void;
    onInsert(key: string, fromMenu: boolean): void;
    onMenuOpenChange(open: boolean): void;
    onCloseAutoFocus(event: Event): void;
}

/** The placeholder buttons under the input, with the full menu; nothing until they are shown. */
export const PlaceholdersRow = ({
    vm,
    rowRef,
    onMouseDown,
    onInsert,
    onMenuOpenChange,
    onCloseAutoFocus
}: PlaceholdersRowProps) => {
    if (!vm.showPlaceholders) {
        return null;
    }

    let loading: React.ReactNode = null;
    if (vm.placeholdersLoading) {
        loading = <Loader size={"sm"} />;
    }
    let placeholdersError: React.ReactNode = null;
    if (vm.placeholdersError) {
        placeholdersError = <Text size={"sm"}>{vm.placeholdersError}</Text>;
    }
    let allMenu: React.ReactNode = null;
    if (vm.placeholders.length > 0) {
        allMenu = (
            <DropdownMenu
                open={vm.menuOpen}
                onOpenChange={onMenuOpenChange}
                onCloseAutoFocus={onCloseAutoFocus}
                trigger={
                    <Button
                        variant={"link"}
                        size={"sm"}
                        text={`${ALL_TEXT} ${vm.placeholders.length}`}
                    />
                }
            >
                {vm.placeholders.map(placeholder => {
                    const token = PlaceholderToken.from(placeholder.key, placeholder.kind);
                    let warning: React.ReactNode = null;
                    if (placeholder.warning) {
                        warning = (
                            <Text size={"sm"} as={"div"}>
                                {placeholder.warning.message}
                            </Text>
                        );
                    }
                    return (
                        <DropdownMenu.Item
                            key={placeholder.key}
                            onClick={() => onInsert(placeholder.key, true)}
                            text={
                                <>
                                    <Text>{`${placeholder.label} ${token.text()}`}</Text>
                                    {warning}
                                </>
                            }
                        />
                    );
                })}
            </DropdownMenu>
        );
    }

    return (
        <div
            ref={rowRef}
            className={"flex flex-wrap items-center gap-xs-plus"}
            onMouseDown={onMouseDown}
        >
            <Text size={"sm"}>{INSERT_TEXT}</Text>
            {loading}
            {placeholdersError}
            {vm.quickPlaceholders.map(placeholder => {
                const token = PlaceholderToken.from(placeholder.key, placeholder.kind);
                return (
                    <Tooltip
                        key={placeholder.key}
                        content={placeholder.label}
                        trigger={
                            <Button
                                variant={"secondary"}
                                size={"sm"}
                                text={token.text()}
                                onClick={() => onInsert(placeholder.key, false)}
                            />
                        }
                    />
                );
            })}
            {allMenu}
        </div>
    );
};
