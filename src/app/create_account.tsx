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
import { BackButton } from "../Components/BackButton";
import FormField from "../Components/FormField";

const US_REGIONS = [
  "Northeast",
  "Southeast",
  "Midwest",
  "Southwest",
  "West",
  "Pacific Northwest",
  "Alaska",
  "Hawaii",
];

export default function CreateAccount() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [region, setRegion] = useState<string>();

  const canSubmit =
    name.trim() && email.includes("@") && password.length >= 8 && region;

  const createAccount = () => {
    // TODO: call your sign-up endpoint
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
            Your sensors, zone and care log stay with you on any device.
          </Text>
        </View>

        <View style={styles.form}>
          <FormField
            label="Name"
            value={name}
            onChangeText={setName}
            placeholder="Full name"
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
          />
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
          <FormField
            label="Your region"
            type="select"
            options={US_REGIONS}
            value={region}
            onChange={setRegion}
            placeholder="Select your region"
          />
        </View>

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
    paddingBottom: 40,
    gap: 28,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logo: { width: 140, height: 64 },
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
  form: { gap: 5 },
  button: {
    height: 52,
    borderRadius: 12,
    backgroundColor: "#D9A94A",
    alignItems: "center",
    justifyContent: "center",
    marginTop: "auto",
  },
  buttonText: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 17,
    color: "#15171A",
  },
});
