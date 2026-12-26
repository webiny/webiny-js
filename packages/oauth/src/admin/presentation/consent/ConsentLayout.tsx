import React from "react";
import { Heading } from "@webiny/admin-ui";
import { Logo } from "@webiny/app-admin";

export interface ConsentLayoutProps {
    title: string;
    children: React.ReactNode;
}

/**
 * The bare, centered page the consent screens use, like the sign-in screens: no navigation, so
 * nothing pulls the person away from the answer the app is waiting for.
 */
export const ConsentLayout = ({ title, children }: ConsentLayoutProps) => {
    return (
        <div className={"w-full h-screen bg-neutral-light flex-1"}>
            <section className={"m-auto flex flex-col justify-center min-h-screen"}>
                <div className={"mx-auto"}>
                    <Logo />
                </div>
                <div className={"w-full max-w-[480px] mx-auto my-lg"}>
                    <div className={"relative p-lg pt-md bg-neutral-base rounded-xl"}>
                        <div className={"mb-md"}>
                            <Heading level={4}>{title}</Heading>
                        </div>
                        {children}
                    </div>
                </div>
            </section>
        </div>
    );
};
