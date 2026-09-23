import { Image, Pressable, StyleSheet, Text, View } from "react-native";


export default function Index() {
  return (
    <View style={styles.container}>
      <Image style={styles.logo} source={require("../../assets/images/floracle_logo.png")}></Image>
      <Text style={styles.logo_wordmark}>Floracle </Text>

       <Text style={{ color: "white", fontSize: 38, marginBottom: 20, fontFamily: "IBM Plex Sans", fontWeight: "600", textAlign: "center" }}>
        Plants tell you what they need
      </Text>
      <Text style={{ fontFamily: "IBM Plex Sans", color: "#A9A8CE", fontSize: 16, marginBottom: 20, textAlign: "center" }}>
        Setup, sit back, and relax, Floracle has got you covered! Floracle reads the light, humidity and soil in your actual room.
      </Text>
  
      <Pressable
        style={({ pressed }) => [styles.pressable, pressed && styles.pressablePressed]}
        onPress={() => alert("Hello World!")}
      >
        <Text style={styles.pressableText}>Sign in with Apple</Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.pressable, pressed && styles.pressablePressed]}
        onPress={() => alert("Hello World!")}
      >
        <Text style={styles.pressableText}>Create Account</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#16173A",
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 20,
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
    fontWeight: "bold"
  },  
  pressablePressed: {
    backgroundColor: "gray",
  },
});
