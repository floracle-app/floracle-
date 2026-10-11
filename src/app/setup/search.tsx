import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackButton } from "../../Components/BackButton";
import { StepDots } from "../../Components/StepDots";
import { F, usePalette } from "../../Components/WizardTheme";

export default function SearchStep() {
  const P = usePalette();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: P.bg }}>
      <ScrollView
        contentContainerStyle={s.page}
        bounces={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.nav}>
          <BackButton dark={P.dark} />
          <Image
            source={require("../../../assets/images/updated_floracle_logo.png")}
            style={s.mark}
          />
          <View style={{ width: 44 }} />
        </View>

        <View style={{ marginTop: 20 }}>
          <Text style={[s.kicker, { color: P.kicker }]}>Step 3 of 4</Text>
          <Text style={[s.title, { color: P.ink }]}>What are you growing?</Text>
          <Text style={[s.sub, { color: P.mute }]}>
            Search by common or botanical name. We'll pull its care needs for
            you.
          </Text>
        </View>

        <View style={{ marginTop: 24, gap: 20 }}>
          <View
            style={[
              s.field,
              {
                backgroundColor: focused ? P.fieldFocus : P.field,
                borderColor: focused ? P.focusLine : P.line,
              },
            ]}
          >
            <Ionicons name="search" size={20} color={P.mute} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Monstera, spider plant, fern…"
              placeholderTextColor={P.placeholder}
              selectionColor={P.focusLine}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              returnKeyType="search"
              autoCorrect={false}
              style={[s.input, { color: P.ink }]}
            />
          </View>

          <View style={s.hero}>
            <View style={[s.shadow, { width: 150, marginLeft: -75 }]} />
            <Image
              source={require("../../../assets/images/monstera_stone_pot.png")}
              style={s.plant}
              resizeMode="contain"
            />
          </View>

          <Text style={[s.hint, { color: P.mute }]}>
            Not sure of the name? Try the leaf shape, like "split leaf".
          </Text>
        </View>

        <View style={{ flex: 1, minHeight: 24 }} />

        <View style={{ gap: 20 }}>
          <StepDots index={2} total={4} />
          <Pressable
            onPress={() => router.push("/setup/confirm")}
            disabled={!query.trim()}
            style={({ pressed }) => [
              s.cta,
              {
                backgroundColor: pressed ? P.accentPressed : P.accent,
                opacity: query.trim() ? 1 : 0.5,
              },
            ]}
          >
            <Text style={[s.ctaText, { color: P.onAccent }]}>Search</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 24 },
  nav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: -10,
  },
  mark: { width: 28, height: 28, resizeMode: "contain" },
  kicker: { fontSize: 14, fontFamily: F.medium },
  title: {
    fontSize: 30,
    fontFamily: F.semibold,
    letterSpacing: -0.9,
    lineHeight: 34,
    marginTop: 8,
  },
  sub: { fontSize: 17, fontFamily: F.regular, lineHeight: 25, marginTop: 10 },
  field: {
    minHeight: 52,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: { flex: 1, fontSize: 17, fontFamily: F.regular, paddingVertical: 12 },
  hero: {
    marginTop: 4,
    height: 236,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  shadow: {
    position: "absolute",
    bottom: 2,
    left: "50%",
    height: 16,
    borderRadius: 999,
    backgroundColor: "#000",
    opacity: 0.35,
  },
  plant: { height: 236, width: "100%" },
  hint: {
    fontSize: 15,
    fontFamily: F.regular,
    lineHeight: 22,
    textAlign: "center",
    marginTop: -4,
  },
  cta: {
    minHeight: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { fontSize: 17, fontFamily: F.semibold },
});
