import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { IConsentPresenter } from "./abstractions.js";
import { ConsentTenant } from "./ConsentTenant.js";

export interface ConsentCardProps {
    presenter: IConsentPresenter;
}

export const ConsentCard = createReactiveComponent(function ConsentCard({
    presenter
}: ConsentCardProps) {
    const { consent, error } = presenter.vm;
    if (!consent) {
        return null;
    }

    return (
        <div className={"flex flex-col gap-md"} data-testid={"oauth-consent"}>
            <div className={"flex items-center gap-sm"}>
                {consent.clientLogoUri ? (
                    <img
                        src={consent.clientLogoUri}
                        alt={`${consent.clientName} logo`}
                        referrerPolicy={"no-referrer"}
                        className={"w-[32px] h-[32px] shrink-0 rounded-sm object-contain"}
                    />
                ) : null}
                <Text as={"div"}>
                    <strong>{consent.statement}</strong>
                </Text>
            </div>
            <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                {consent.details}
            </Text>
            <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                {consent.clientNote}
            </Text>
            <ConsentTenant presenter={presenter} />
            <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                Signed in as {consent.signedInAs}. Only allow it if you started this login.
            </Text>
            {error ? <Alert type={"danger"}>{error}</Alert> : null}
            <div className={"flex justify-end gap-sm"}>
                <Button
                    text={"Deny"}
                    variant={"secondary"}
                    disabled={consent.answering}
                    onClick={() => presenter.deny()}
                />
                <Button
                    text={consent.answering ? "Answering..." : "Allow"}
                    variant={"primary"}
                    disabled={!consent.canAllow}
                    onClick={() => presenter.allow()}
                />
            </div>
        </div>
    );
});
