"use client";

import { useEffect } from "react";
import { LiquidLens, UNIME_LIQUID_LENS_CONFIG } from "@/lib/liquid-lens";

export default function LiquidLensProvider() {
  useEffect(() => {
    LiquidLens.init(UNIME_LIQUID_LENS_CONFIG);
    return () => {
      LiquidLens.destroy();
    };
  }, []);

  return null;
}
