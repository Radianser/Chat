import { createContext } from 'react';

export interface MobileContextType {
    windowWidth: number;
    isChatOpened: boolean;
}

export interface MobileContextValue {
    ergonomics: MobileContextType;
    setErgonomics: React.Dispatch<React.SetStateAction<MobileContextType>>;
}

export const MobileContext = createContext<MobileContextValue | null>(null);