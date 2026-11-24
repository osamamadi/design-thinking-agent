"use client";

import { createContext, useContext } from "react";

export interface ShellContextValue {
  openMenu: () => void;
}

export const ShellContext = createContext<ShellContextValue>({ openMenu: () => {} });
export const useShell = () => useContext(ShellContext);
