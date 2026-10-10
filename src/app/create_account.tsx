import { Image, ImageBackground, StyleSheet, Text, View } from "react-native";
import { BackButton } from "../Components/BackButton";
import FormField from "../Components/FormField";
export default function CreateAccount() {
  return (
    <ImageBackground
      source={require("../../assets/images/floracle-updated-bg.jpg")}
      style={styles.container}
      resizeMode="cover"
    >
      <View style={styles.header}>
        <BackButton dark={true} />
        <Image
          style={styles.logo}
          source={require("../../assets/images/updated_floracle_logo.png")}
        ></Image>
      </View>

      <Text style={styles.title}>Create your account</Text>
      <Text style={styles.subtitle}>
        Your sensors, zone and care log stay with you on any device.
      </Text>
      <FormField label="Name" placeholder="Full name" />
      <FormField label="Email" placeholder="Enter your email" />
      <FormField
        label="Password"
        placeholder="At least 8 characters"
        secureTextEntry
      />
      <FormField
        label="Confirm password"
        placeholder="Re-enter your password"
      />
    </ImageBackground>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    padding: 20,
  },
  title: {
    color: "white",
    fontSize: 34,
    marginBottom: 5,
    fontFamily: "IBM Plex Sans",
    fontWeight: "500",
    textAlign: "center",
    marginTop: -50,
    alignSelf: "flex-start",
  },
  logo: {
    width: 200,
    height: 200,
    marginBottom: 20,
  },
  subtitle: {
    fontFamily: "IBM Plex Sans",
    color: "#b1b1ba",
    fontSize: 16,
    marginBottom: 26,
    textAlign: "left",
    alignSelf: "flex-start",
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 50,
    alignSelf: "flex-start",
    marginTop: -20,
  },
});
