import React from "react";
import { useEffect } from "react";
import { useRef } from "react";

interface FormLockProps {
    isLocked: boolean;
    children: React.ReactNode;
}

export const FormLock = ({ isLocked, children }: FormLockProps) => {
    const wrapper = useRef<HTMLFieldSetElement>(null);

    useEffect(() => {
        if (wrapper.current) {
            wrapper.current.inert = isLocked;
        }
    }, [isLocked]);

    return (
        <fieldset ref={wrapper} disabled={isLocked} className={"m-0 min-w-0 p-0"}>
            {children}
        </fieldset>
    );
};
