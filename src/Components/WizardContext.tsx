import { useFocusEffect } from "expo-router";
import { createContext, useCallback, useContext, useState } from "react";

export const STEPS = ["zone", "vessel", "search", "confirm"] as const;
export type Step = (typeof STEPS)[number];

type Footer = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

export type Plant = {
  id: string; // UUID, same as the backend plant table (scripts/make-plant-ids.mjs)
  species: string; // "Chlorophytum comosum"
  common_name: string; // "Spider plant"
  category: string; // "hardy", "succulent", ... (from scripts/seed-plants.mjs)
  photo_url: string | null; // thumbnail shown in the search list
  photo_credit: string | null; // attribution text for CC BY photos
  min_soil_moist: number;
  max_soil_moist: number;
  min_temp: number;
  max_temp: number;
  min_light_lux: number;
  max_light_lux: number;
};

type Data = {
  userId?: string;
  zoneName?: string;
  vesselName?: string;
  vesselSensorId?: string; // MAC of the soil sensor paired in the vessel step
  zoneSensorId?: string; // MAC of the room sensor paired in the zone step
  plant?: Plant;
  photoUri?: string; // the user's own photo of the plant, from the scan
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
// useFocusEffect (not useEffect) so the button is re-applied every time this
// screen comes back into view, e.g. after pressing Back.
export function useWizardFooter(f: Footer) {
  const { setFooter } = useWizard();
  useFocusEffect(
    useCallback(() => {
      setFooter(f);
    }, [f.label, f.disabled, f.loading, f.onPress]),
  );
}
