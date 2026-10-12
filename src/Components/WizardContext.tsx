import { createContext, useContext, useEffect, useState } from "react";

export const STEPS = ["zone", "vessel", "search", "confirm"] as const;
export type Step = (typeof STEPS)[number];

type Footer = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

export type Plant = {
  id: number;
  species: string; // "Chlorophytum comosum"
  common_name: string; // "Spider plant"
  min_soil_moist: number;
  max_soil_moist: number;
  min_temp: number;
  max_temp: number;
  min_light_lux: number;
  max_light_lux: number;
};

type Data = {
  zoneName?: string;
  vesselName?: string;
  plant?: Plant;
  vesselSize?: "small" | "medium" | "large";
};

type WizardValue = {
  data: Data;
  setData: (d: Partial<Data>) => void;
  footer: Footer | null;
  setFooter: (f: Footer | null) => void;
};

const WizardCtx = createContext<WizardValue | null>(null);

export function WizardProvider({ children }: { children: React.ReactNode }) {
  const [data, set] = useState<Data>({});
  const [footer, setFooter] = useState<Footer | null>(null);

  return (
    <WizardCtx.Provider
      value={{
        data,
        setData: (d) => set((p) => ({ ...p, ...d })),
        footer,
        setFooter,
      }}
    >
      {children}
    </WizardCtx.Provider>
  );
}

export function useWizard() {
  const ctx = useContext(WizardCtx);
  if (!ctx)
    throw new Error(
      "useWizard must be used inside WizardProvider (app/setup/_layout.tsx)",
    );
  return ctx;
}

// Each step page calls this to set the button under the dots
export function useWizardFooter(f: Footer) {
  const { setFooter } = useWizard();
  useEffect(() => {
    setFooter(f);
  }, [f.label, f.disabled, f.loading, f.onPress]);
}
