import { router } from "expo-router";
import { useState } from "react";
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import BackButton from "../Components/BackButton";
import FormField from "../Components/FormField";

export default function CreateAccount() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [zipCode, setZipCode] = useState("");

  const canSubmit =
    firstName.trim() &&
    lastName.trim() &&
    email.includes("@") &&
    password.length >= 8 &&
    /^\d{5}$/.test(zipCode);

  const createAccount = () => {
    // TODO: call your sign-up endpoint with:
    // { firstName: firstName.trim(), lastName: lastName.trim(), email, password, zipCode }
    router.replace("/demo_page");
  };

  return (
    <ImageBackground
      source={require("../../assets/images/floracle-updated-bg.jpg")}
      style={styles.bg}
      resizeMode="cover"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View style={styles.header}>
          <BackButton dark />
          <Image
            style={styles.logo}
            source={require("../../assets/images/updated_floracle_logo.png")}
          />
          <View style={{ width: 44 }} />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>
            Your sensors, zones and care log stay with you on any device.
          </Text>
        </View>

        <View style={styles.form}>
          <View style={styles.nameRow}>
            <View style={styles.nameCol}>
              <FormField
                label="First name"
                value={firstName}
                onChangeText={setFirstName}
                placeholder="First"
                autoComplete="given-name"
                textContentType="givenName"
                autoCapitalize="words"
              />
            </View>
            <View style={styles.nameCol}>
              <FormField
                label="Last name"
                value={lastName}
                onChangeText={setLastName}
                placeholder="Last"
                autoComplete="family-name"
                textContentType="familyName"
                autoCapitalize="words"
              />
            </View>
          </View>

          <FormField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
          />

          <FormField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 8 characters"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
          />

          <View style={{ gap: 8 }}>
            <FormField
              label="Zip code"
              value={zipCode}
              onChangeText={(t) => setZipCode(t.replace(/\D/g, "").slice(0, 5))}
              placeholder="11706"
              keyboardType="number-pad"
              autoComplete="postal-code"
              textContentType="postalCode"
            />
            <Text style={styles.helper}>
              Sets the local climate Floracle uses for watering forecasts.
            </Text>
          </View>
        </View>

        <View style={styles.bottom}>
          <Pressable
            onPress={createAccount}
            disabled={!canSubmit}
            style={({ pressed }) => [
              styles.button,
              !canSubmit && { opacity: 0.4 },
              pressed && { backgroundColor: "#BF9139" },
            ]}
          >
            <Text style={styles.buttonText}>Create account</Text>
          </Pressable>

          <Text style={styles.legal}>
            By continuing you agree to the{" "}
            <Text style={styles.link}>Terms</Text> and{" "}
            <Text style={styles.link}>Privacy Policy</Text>.
          </Text>

          <View style={styles.divider} />

          <View style={styles.signInRow}>
            <Text style={styles.legal}>Already have an account? </Text>
            <Pressable onPress={() => router.push("./index")} hitSlop={8}>
              <Text style={styles.signIn}>Sign in</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: "#15171A" },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 56,
    paddingBottom: 32,
    gap: 28,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logo: { width: 64, height: 64 },
  title: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 32,
    lineHeight: 38,
    color: "#EEEDE8",
  },
  subtitle: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    lineHeight: 24,
    color: "#A9A8CE",
  },
  form: { gap: 20 },
  nameRow: { flexDirection: "row", gap: 12 },
  nameCol: { flex: 1 },
  helper: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: "#A9A8CE",
  },
  bottom: { marginTop: "auto", gap: 16 },
  button: {
    height: 52,
    borderRadius: 12,
    backgroundColor: "#D9A94A",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 17,
    color: "#15171A",
  },
  legal: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: "#A9A8CE",
    textAlign: "center",
  },
  link: { color: "#D9A94A" },
  divider: { height: 1, backgroundColor: "rgba(238,237,232,0.12)" },
  signInRow: { flexDirection: "row", justifyContent: "center" },
  signIn: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
    color: "#D9A94A",
  },
});
