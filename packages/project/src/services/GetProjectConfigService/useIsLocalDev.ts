import { useContext } from "react";
import { LocalDevContext } from "./LocalDevContext.js";

export const useIsLocalDev = () => {
    return useContext(LocalDevContext);
};
