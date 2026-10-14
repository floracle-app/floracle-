import {
  BitcountGridDouble_500Medium,
  useFonts,
} from "@expo-google-fonts/bitcount-grid-double";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import KeyboardScreen from "../Components/KeyboardScreen";
import { WelcomeOverlay } from "../Components/WelcomeOverlay";
import { setCurrentUserId } from "../auth";
import { API_URL } from "../config";
import type { LoginRequest, User } from "../types/api";

export default function Index() {
  const [logoFont] = useFonts({
    BitcountGridDouble_500Medium,
  });
  const [welcome, setWelcome] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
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
      const res = await fetch(`${API_URL}/api/users/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setError("Wrong email or password.");
        return;
      }
      const user: User = await res.json();
      setCurrentUserId(String(user.id));
      setWelcome(user.firstName ?? "");
    } catch (e) {
      setError(`Error: ${String(e)}`);
      console.error(e);
    } finally {
      setLoading(false);
    }
  };
  const dark = useColorScheme() === "dark";

  if (!logoFont) {
    return null;
  }
  return (
    <ImageBackground
      source={require("../../assets/images/floracle-updated-bg.jpg")}
      style={styles.container}
      resizeMode="cover"
    >
      <KeyboardScreen
        contentContainerStyle={{
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View>
          <View style={{ flexDirection: "column", alignItems: "center" }}>
            <Image
              style={styles.logo}
              source={require("../../assets/images/updated_floracle_logo.png")}
            ></Image>
            <Text style={styles.logo_wordmark}>Floracle </Text>
          </View>

          <Text
            style={{
              color: "white",
              fontSize: 32,
              marginBottom: 20,
              fontFamily: "IBM Plex Sans",
              fontWeight: "500",
              textAlign: "center",
              marginTop: 32,
            }}
          >
            Plants tell{"\n"}what they need
          </Text>
          <Text
            style={{
              fontFamily: "IBM Plex Sans",
              color: "#A9A8CE",
              fontSize: 18,
              marginBottom: 20,
              textAlign: "center",
            }}
          >
            Sign in to see what your sensors have logged.
          </Text>
          <Text style={styles.label}>Email:</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            style={[styles.input, emailFocused && styles.inputFocused]}
            onFocus={() => setEmailFocused(true)}
            onBlur={() => setEmailFocused(false)}
            placeholder="Email"
            placeholderTextColor={dark ? "#9796BF" : "#6F6C90"}
            selectionColor={dark ? "#D9A94A" : "#6F6C90"}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          ></TextInput>
          <Text style={styles.label}>Password:</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            style={[styles.input, passwordFocused && styles.inputFocused]}
            onFocus={() => setPasswordFocused(true)}
            onBlur={() => setPasswordFocused(false)}
            placeholder="Password"
            secureTextEntry={true}
            placeholderTextColor={dark ? "#9796BF" : "#6F6C90"}
            selectionColor={dark ? "#D9A94A" : "#6F6C90"}
          ></TextInput>
          {error ? (
            <Text
              style={{
                color: "#E5877F",
                fontSize: 14,
                marginTop: 16,
                textAlign: "center",
              }}
            >
              {error}
            </Text>
          ) : null}
          <Pressable
            style={({ pressed }) => [
              styles.createAccountPressable,
              !canSubmit && { opacity: 0.4 },
              pressed && styles.createAccountPressablePressed,
            ]}
            onPress={signIn}
            disabled={!canSubmit || welcome !== null}
          >
            {loading ? (
              <ActivityIndicator color="black" />
            ) : (
              <Text style={styles.createAccountText}>Sign in</Text>
            )}
          </Pressable>
          <Text
            style={{
              color: "#A9A8CE",
              fontSize: 14,
              marginTop: 40,
              textAlign: "center",
            }}
          >
            New here?{" "}
            <Text
              style={{ color: "#D9A94A", fontWeight: "600" }}
              onPress={() => {
                router.replace("./create_account");
              }}
            >
              Create an account.
            </Text>
          </Text>
          <Text
            style={{
              color: "#A9A8CE",
              fontSize: 14,
              marginTop: 20,
              textAlign: "center",
            }}
          >
            By signing in, you agree to our Terms of Service and Privacy Policy.
          </Text>
        </View>
      </KeyboardScreen>
      <WelcomeOverlay
        visible={welcome !== null}
        variant="signin"
        title={`Welcome back, ${welcome ?? ""}`}
        subtitle="Signed in"
        onDone={() => router.replace("./dashboard")}
      />
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#15171A",
    padding: 20,
  },
  logo: {
    width: 220,
    height: 220,
    marginBottom: -55,
    marginTop: -20,
  },
  logo_wordmark: {
    fontSize: 24,
    alignSelf: "center",
    color: "#DDA858",
    marginBottom: 12,
    marginLeft: 8,
    fontFamily: "BitcountGridDouble_500Medium",
  },
  createAccountText: {
    fontSize: 16,
    fontWeight: "500",
    color: "black",
  },
  createAccountPressable: {
    borderWidth: 1,
    borderColor: "#4A4C85",
    backgroundColor: "#D9A94A",
    borderRadius: 12,
    padding: 10,
    margin: 10,
    width: 350,
    height: 60,
    justifyContent: "center",
    alignItems: "center",
    fontWeight: "bold",
    marginTop: 30,
  },
  createAccountPressablePressed: {
    backgroundColor: "#BF9139",
  },
  input: {
    borderWidth: 1,
    borderColor: "#4A4C85",
    backgroundColor: "",
    borderRadius: 12,
    padding: 10,
    margin: 10,
    width: 350,
    height: 60,
    justifyContent: "center",
    alignItems: "center",
    color: "white",
  },
  inputFocused: {
    borderColor: "#D9A94A",
    backgroundColor: "rgb(26, 26, 45)",
  },
  label: {
    color: "#d6d6e3",
    fontSize: 14,
    alignSelf: "flex-start",
    marginLeft: 10,
    marginTop: 2,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 48,
    gap: 32,
  },
});
