import { ImageBackground, StyleSheet, Text } from "react-native";
export default function CreateAccount() {
  return (
    <ImageBackground
      source={require("../../assets/images/floracle-updated-bg.jpg")}
      style={styles.container}
      resizeMode="cover"
    >
      <Text>Create Account</Text>
    </ImageBackground>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
