import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { D } from "./dashTheme";

type Props = { width: number; height?: number; opacity?: number };

export default function ContactShadow({
  width,
  height = width * 0.12,
  opacity = 0.55,
}: Props) {
  return (
    <Svg width={width} height={height} pointerEvents="none">
      <Defs>
        <RadialGradient id="ambient" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop offset="0" stopColor={D.shadow} stopOpacity={opacity * 0.45} />
          <Stop offset="1" stopColor={D.shadow} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="contact" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop offset="0" stopColor={D.shadow} stopOpacity={opacity} />
          <Stop offset="0.6" stopColor={D.shadow} stopOpacity={opacity * 0.3} />
          <Stop offset="1" stopColor={D.shadow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {/* wide, faint ambient layer */}
      <Ellipse
        cx={width / 2}
        cy={height / 2}
        rx={width / 2}
        ry={height / 2}
        fill="url(#ambient)"
      />
      {/* tight, darker contact layer */}
      <Ellipse
        cx={width / 2}
        cy={height / 2}
        rx={width * 0.32}
        ry={height * 0.3}
        fill="url(#contact)"
      />
    </Svg>
  );
}
