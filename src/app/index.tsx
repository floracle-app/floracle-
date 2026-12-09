import { Redirect, router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import AnimatedWallpaper from "../Components/AnimatedWallpaper";
import FormField from "../Components/FormField";
import GoogleAuthButton from "../Components/GoogleAuthButton";
import KeyboardScreen from "../Components/KeyboardScreen";
import { WelcomeOverlay } from "../Components/WelcomeOverlay";
import { alpha, D, F, R } from "../Components/dashTheme";
import { getCurrentUserId } from "../auth";
import { getApiUrl } from "../config";
import { completeUserSession } from "../services/userAccount";
import type { LoginRequest, User } from "../types/api";

export default function Index() {
  // Signed in from a saved session (restored in _layout before this renders): skip the
  // form. Checked once on mount, so signing in here still plays the welcome animation.
  const [restored] = useState(() => getCurrentUserId() !== null);
  const [welcome, setWelcome] = useState<{ name: string; isNewUser: boolean; userId: string } | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const canSubmit = email.includes("@") && password.length > 0 && !loading;

  const signIn = async () => {
    setError("");
    setLoading(true);
    try {
      const body: LoginRequest = {
        email: email.trim().toLowerCase(),
        password,
      };
      const res = await fetch(`${getApiUrl()}/api/users/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setError("Wrong email or password.");
        return;
      }
      const user: User = await res.json();
      completeUserSession(user);
      setWelcome({ name: user.firstName ?? "", isNewUser: false, userId: String(user.id) });
    } catch (e) {
      setError(`Error: ${String(e)}`);
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (restored) return <Redirect href="/dashboard" />;

  return (
    <AnimatedWallpaper>
      <KeyboardScreen contentContainerStyle={s.scroll}>
        <View style={s.content}>

          {/* Logo + wordmark */}
          <View style={s.brand}>
            <Image
              style={s.logo}
              source={require("../../assets/images/updated_floracle_logo.png")}
            />
            <Text style={s.wordmark}>Floracle</Text>
          </View>

          {/* Headline */}
          <View style={s.headline}>
            <Text style={s.title}>Plants tell{"\n"}what they need</Text>
            <Text style={s.sub}>Sign in to see what your sensors have logged.</Text>
          </View>

          {/* Form */}
          <View style={s.form}>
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
              placeholder="Your password"
              secureTextEntry
              autoComplete="password"
              textContentType="password"
            />
            {error ? (
              <Text style={s.error}>{error}</Text>
            ) : null}
          </View>

          {/* CTA */}
          <View style={s.actions}>
            <Pressable
              style={({ pressed }) => [
                s.btn,
                !canSubmit && { opacity: 0.4 },
                pressed && { opacity: 0.82 },
              ]}
              onPress={signIn}
              disabled={!canSubmit || welcome !== null}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color={D.onPrimary} />
              ) : (
                <Text style={s.btnText}>Sign in</Text>
              )}
            </Pressable>

            <GoogleAuthButton
              disabled={loading || welcome !== null}
              onSuccess={(user, isNewUser) =>
                setWelcome({ name: user.firstName ?? "", isNewUser, userId: String(user.id) })
              }
              onError={setError}
            />

            <View style={s.divider} />

            <Text style={s.legal}>
              New here?{" "}
              <Text
                style={s.link}
                onPress={() => router.replace("./create_account")}
              >
                Create an account.
              </Text>
            </Text>
            <Text style={s.tiny}>
              By signing in you agree to our Terms of Service and Privacy Policy.
            </Text>
            <Text style={s.tiny} onPress={() => router.push("/server")}>
              Server settings
            </Text>
            {/* Development builds only (never in a release): replay Sprout's onboarding
                without creating a new account. No user is signed in from here. */}
            {__DEV__ && (
              <Text style={s.tiny} onPress={() => router.push("/onboarding")}>
                Preview Sprout (dev)
              </Text>
            )}
          </View>

        </View>
      </KeyboardScreen>

      <WelcomeOverlay
        visible={welcome !== null}
        variant={welcome?.isNewUser ? "welcome" : "signin"}
        title={welcome?.isNewUser ? "Welcome to Floracle" : `Welcome back, ${welcome?.name ?? ""}`}
        subtitle={welcome?.isNewUser ? "Let's set up your first zone." : "Signed in"}
        onDone={() =>
          welcome?.isNewUser
            ? router.replace({ pathname: "/onboarding", params: { userId: welcome.userId } })
            : router.replace("./dashboard")
        }
      />
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 28,
    paddingVertical: 32,
    gap: 28,
  },
  brand: {
    alignItems: "center",
    gap: 0,
  },
  logo: {
    width: 180,
    height: 180,
    marginBottom: -44,
    marginTop: -16,
  },
  wordmark: {
    fontFamily: "BitcountGridDouble_500Medium",
    fontSize: 28,
    color: D.primary,
    letterSpacing: 1,
  },
  headline: {
    gap: 10,
    alignItems: "center",
  },
  title: {
    fontFamily: F.x,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.5,
    color: D.ink,
    textAlign: "center",
  },
  sub: {
    fontFamily: F.r,
    fontSize: 16,
    lineHeight: 23,
    color: D.sub,
    textAlign: "center",
  },
  form: {
    gap: 4,
  },
  error: {
    fontFamily: F.r,
    fontSize: 14,
    color: D.redText,
    textAlign: "center",
    marginTop: 4,
  },
  actions: {
    gap: 12,
  },
  btn: {
    height: 56,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: {
    fontFamily: F.d,
    fontSize: 18,
    color: D.onPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: alpha(D.ink, 0.1),
    marginVertical: 4,
  },
  legal: {
    fontFamily: F.r,
    fontSize: 14,
    lineHeight: 20,
    color: D.sub,
    textAlign: "center",
  },
  link: {
    fontFamily: F.s,
    color: D.primary,
  },
  tiny: {
    fontFamily: F.r,
    fontSize: 12,
    lineHeight: 17,
    color: D.faint,
    textAlign: "center",
  },
});
