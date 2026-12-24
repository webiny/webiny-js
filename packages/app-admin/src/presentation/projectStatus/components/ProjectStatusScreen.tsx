import React from "react";
import { Heading } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as LockIcon } from "@webiny/icons/lock.svg";
import { ReactComponent as PowerIcon } from "@webiny/icons/power_settings_new.svg";
import { Logo } from "~/base/ui/Logo.js";
import type { ProjectStatusPresenter } from "../abstractions.js";

export interface ProjectStatusScreenProps {
    screen: ProjectStatusPresenter.Screen;
}

const ICONS: Record<ProjectStatusPresenter.Screen["state"], React.ReactNode> = {
    loginBlocked: (
        <div className={"flex size-10 items-center justify-center rounded-lg bg-warning-muted"}>
            <LockIcon className={"size-lg fill-warning-xstrong"} />
        </div>
    ),
    shutDown: (
        <div className={"flex size-10 items-center justify-center rounded-lg bg-destructive"}>
            <PowerIcon className={"size-lg fill-neutral-base"} />
        </div>
    )
};

// Same shell as the login screen, which this replaces before sign-in.
export const ProjectStatusScreen = ({ screen }: ProjectStatusScreenProps) => {
    return (
        <div
            className={"fixed inset-0 overflow-y-auto bg-neutral-light"}
            data-testid={"project-status-screen"}
            data-project-status={screen.state}
        >
            <section className={"flex min-h-screen flex-col justify-center p-lg"}>
                <div className={"mx-auto"}>
                    <Logo />
                </div>
                <div className={"mx-auto my-lg w-full max-w-[480px]"}>
                    <div className={"flex flex-col gap-md rounded-xl bg-neutral-base p-lg"}>
                        {ICONS[screen.state]}
                        <div className={"flex flex-col gap-xs"}>
                            <Heading level={4}>{screen.title}</Heading>
                            <Text as={"div"} size={"md"} className={"text-neutral-strong"}>
                                {screen.message}
                            </Text>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};
