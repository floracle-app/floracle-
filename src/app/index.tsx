import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

export default function Index() {
  return (
    <View style={styles.container}>
      <Image style={styles.logo} source={require("../../assets/images/floracle_logo.png")}></Image>
      <Text style={styles.logo_wordmark}>Floracle </Text>

       <Text style={{ color: "white", fontSize: 32, marginBottom: 20, fontFamily: "IBM Plex Sans", fontWeight: "600", textAlign: "center", marginTop: 32 }}>
        Plants tell you       what they need
      </Text>
      <Text style={{ fontFamily: "IBM Plex Sans", color: "#A9A8CE", fontSize: 18, marginBottom: 20, textAlign: "center" }}>
       Floracle has got you covered! Floracle reads the light, humidity and soil in your actual room.
      </Text>
  
      <Pressable
        style={({ pressed }) => [styles.pressable, pressed && styles.pressablePressed]}
        onPress={() => alert("Hello World!")}
      >
        <Text style={styles.pressableText}>Sign in with Apple</Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.createAccountPressable, pressed && styles.pressablePressed]}
        onPress={() => alert("Hello World!")}
      >
      <Text style={styles.createAccountText}>Create Account</Text>
      </Pressable>
      <Text style={{ color: "white", fontSize: 16, marginTop: 30, textAlign: "center", fontWeight: "600" }}>
        Look around first
      </Text>
      <Text style={{ color: "#A9A8CE", fontSize: 14, marginTop: 40, textAlign: "center" }}>
        Already have an account? <Text style={{ color: "#D9A94A", fontWeight: "600" }} onPress={() => {router.push("/sign_in")}}>Sign in.</Text>
      </Text>
       <Text style={{ color: "#A9A8CE", fontSize: 14, marginTop: 20, textAlign: "center" }}>
        By signing in, you agree to our Terms of Service and Privacy Policy.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#16173A",
    padding: 20,
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 10,
  },
  logo_wordmark: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#D9A94A",
    marginBottom: 20,
  },
  pressableText: {
    fontSize: 16,
    fontWeight: "500",
    color: "white",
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
    fontWeight: "bold"
  },  
  createAccountPressablePressed: {
    backgroundColor: "gray",
  },
  pressable: {
    borderWidth: 1,
    borderColor: "#4A4C85",
    backgroundColor: "16173A",
    borderRadius: 12,
    padding: 10,
    margin: 10,
    width: 350,
    height: 60,
    justifyContent: "center", 
    alignItems: "center",
    fontWeight: "bold",
    marginTop: 40,
  },  
  pressablePressed: {
    backgroundColor: "gray",
  },
});
