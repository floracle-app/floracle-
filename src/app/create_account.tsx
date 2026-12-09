import { router } from "expo-router";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import AnimatedWallpaper from "../Components/AnimatedWallpaper";
import BackButton from "../Components/BackButton";
import FormField from "../Components/FormField";
import GoogleAuthButton from "../Components/GoogleAuthButton";
import KeyboardScreen from "../Components/KeyboardScreen";
import { WelcomeOverlay } from "../Components/WelcomeOverlay";
import { D, F, mix, R } from "../Components/dashTheme";
import { getApiUrl } from "../config";
import { completeUserSession } from "../services/userAccount";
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
      const res = await fetch(`${getApiUrl()}/api/users/create`, {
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
      completeUserSession(user, {
        firstName: user.firstName ?? firstName,
        lastName: user.lastName ?? lastName,
        email: user.email ?? body.email,
        zipcode: user.zipcode ?? zipCode,
      });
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
    <AnimatedWallpaper>
      <WelcomeOverlay
        visible={created}
        title="Welcome to Floracle"
        subtitle="Let's set up your first zone."
        hold={1200}
        onDone={() =>
          // Sprout's onboarding first; it hands off to create-zone with the same userId.
          router.replace({
            pathname: "/onboarding",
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
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            onPress={createAccount}
            disabled={!canSubmit}
            style={({ pressed }) => [
              styles.button,
              !canSubmit && { opacity: 0.4 },
              pressed && { backgroundColor: mix(D.primary, D.shadow, 0.15) },
            ]}
          >
            <Text style={styles.buttonText}>Create account</Text>
          </Pressable>

          <GoogleAuthButton
            label="Sign up with Google"
            disabled={loading || created}
            onSuccess={(user, isNewUser) => {
              if (isNewUser) {
                setNewUserId(String(user.id));
                setCreated(true);
              } else {
                router.replace("/dashboard");
              }
            }}
            onError={setError}
          />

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
    </AnimatedWallpaper>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 44,
    paddingBottom: 24,
    gap: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logo: { width: 140, height: 88 },
  title: {
    fontFamily: F.x,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.4,
    color: D.ink,
  },
  subtitle: {
    fontFamily: F.r,
    fontSize: 15,
    lineHeight: 22,
    color: D.sub,
  },
  form: { gap: 4 },
  nameRow: { flexDirection: "row", gap: 12 },
  nameCol: { flex: 1 },
  helper: {
    fontFamily: F.r,
    fontSize: 13,
    lineHeight: 18,
    color: D.sub,
  },
  bottom: { marginTop: "auto", gap: 12 },
  error: {
    fontFamily: F.r,
    fontSize: 14,
    lineHeight: 19,
    color: D.redText,
    textAlign: "center",
  },
  button: {
    height: 56,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontFamily: F.d,
    fontSize: 18,
    color: D.onPrimary,
  },
  legal: {
    fontFamily: F.r,
    fontSize: 13,
    lineHeight: 18,
    color: D.sub,
    textAlign: "center",
  },
  link: { color: D.primary },
  divider: { height: 1, backgroundColor: D.line },
  signInRow: { flexDirection: "row", justifyContent: "center" },
  signIn: {
    fontFamily: F.s,
    fontSize: 13,
    lineHeight: 18,
    color: D.primary,
  },
});
