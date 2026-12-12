"use client";

import { useEffect } from "react";
import { LiquidLens } from "@/lib/liquid-lens";

export default function LiquidLensSync() {
  useEffect(() => {
    LiquidLens.applyAll();
    const timer = window.setTimeout(() => {
      LiquidLens.applyAll();
    }, 140);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  return null;
}
