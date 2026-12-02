"use client";
import { createContext, useEffect, useState, type ReactNode } from "react";
export type AppTextSize = "system" | "standard" | "large" | "extra";
type Size = AppTextSize;
const choices: Size[] = ["system","standard","large","extra"];
export const AppTextSizeContext = createContext<{size:Size;setSize:(value:Size)=>void}>({size:"system",setSize:()=>{}});
export function AppTextSizeProvider({children}:{children:ReactNode}) {
  const [size,setSize] = useState<Size>("system");
  useEffect(()=>{try {const stored=localStorage.getItem("askbible-app-text-size");if(choices.includes(stored as Size))setSize(stored as Size);}catch{}},[]);
  useEffect(()=>{
    const root=document.documentElement;const oldSize=root.style.fontSize;
    const scale=size==="large"?1.3:size==="extra"?1.6:1;
    root.style.setProperty("--app-text-scale",String(scale));
    root.style.fontSize=size==="system"?"":`${scale*100}%`;
    root.dataset.appTextSize=size;
    return ()=>{root.style.fontSize=oldSize;root.style.removeProperty("--app-text-scale");delete root.dataset.appTextSize;};
  },[size]);
  const select=(value:Size)=>{setSize(value);try{localStorage.setItem("askbible-app-text-size",value);}catch{}};
  return <AppTextSizeContext.Provider value={{size,setSize:select}}>{children}</AppTextSizeContext.Provider>;
}
