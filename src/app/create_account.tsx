import { router } from "expo-router";
import { useState } from "react";
import {
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import BackButton from "../Components/BackButton";
import FormField from "../Components/FormField";
import KeyboardScreen from "../Components/KeyboardScreen";
import { WelcomeOverlay } from "../Components/WelcomeOverlay";
import { setCurrentUserId } from "../auth";
import { API_URL } from "../config";
import type { SignupRequest, User } from "../types/api";

export default function CreateAccount() {
  const [created, setCreated] = useState(false);
  const [newUserId, setNewUserId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const canSubmit =
    firstName.trim() &&
    lastName.trim() &&
    email.includes("@") &&
    password.length >= 8 &&
    /^\d{5}$/.test(zipCode) &&
    !loading;

  const createAccount = async () => {
    console.log("Create account clicked", { email, zipCode });

    setError("");
    setLoading(true);
    try {
      const body: SignupRequest = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        password,
        zipcode: zipCode, // lowercase "zipcode" - the backend expects this exact name
      };
      const res = await fetch(`${API_URL}/users/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setError(
          "Couldn't create your account. Check your zip code, or try a different email.",
        );
        return;
      }
      const user: User = await res.json();
      setCurrentUserId(String(user.id));
      setNewUserId(String(user.id));
      setCreated(true);
    } catch {
      setError("Can't reach the server. Is the backend running?");
      console.error("Network request failed:");
      
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require("../../assets/images/floracle-updated-bg.jpg")}
      style={styles.bg}
      resizeMode="cover"
    >
      <WelcomeOverlay
        visible={created}
        title="Welcome to Floracle"
        subtitle="Let's set up your first zone."
        hold={1200}
        onDone={() =>
          router.replace({
            pathname: "/setup/zone",
            params: { userId: newUserId },
          })
        }
      />
      <KeyboardScreen contentContainerStyle={styles.content}>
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
            <Pressable onPress={() => router.replace("/")} hitSlop={8}>
              <Text style={styles.signIn}>Sign in</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardScreen>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: "#15171A" },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 44,
    paddingBottom: 20,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logo: { width: 140, height: 88 },
  title: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 28,
    lineHeight: 34,
    color: "#EEEDE8",
  },
  subtitle: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 15,
    lineHeight: 21,
    color: "#B4B4B8",
  },
  form: { gap: 12 },
  nameRow: { flexDirection: "row", gap: 12 },
  nameCol: { flex: 1 },
  helper: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: "#B4B4B8",
  },
  bottom: { marginTop: "auto", gap: 12 },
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
    color: "#B4B4B8",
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
