import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, TextInput, useColorScheme, View } from "react-native";

export default function Index() {
const [emailFocused, setEmailFocused] = useState(false);
const [passwordFocused, setPasswordFocused] = useState(false);
const dark = useColorScheme() === "dark";
const [moisture, setMoisture] = useState(50);
useEffect(() => {
  const interval = setInterval(() => {
    const fakeMoisture = Math.floor(Math.random() * 100);
    setMoisture(fakeMoisture);
  }, 3000);

  return () => clearInterval(interval);
}, []);
  return (      
      <View style={styles.container}>
      <Image style={styles.logo} source={require("../../assets/images/floracle_logo.png")}></Image>
      <Text style={styles.logo_wordmark}>Floracle {moisture} </Text>

       <Text style={{ color: "white", fontSize: 32, marginBottom: 20, fontFamily: "IBM Plex Sans", fontWeight: "500", textAlign: "center", marginTop: 32 }}>
        Plants tell you       what they need
      </Text>
      <Text style={{ fontFamily: "IBM Plex Sans", color: "#A9A8CE", fontSize: 18, marginBottom: 20, textAlign: "center" }}>
       Sign in to see what your sensors have logged.
      </Text>
      <Text style={styles.label}>Email:</Text>
      <TextInput
        style={[styles.input, emailFocused && styles.inputFocused]}
        onFocus={() => setEmailFocused(true)}
        onBlur={() => setEmailFocused(false)}
        placeholder="Email"
        placeholderTextColor={dark ? '#9796BF' : '#6F6C90'}
        selectionColor={dark ? '#D9A94A' : '#6F6C90'}>
      </TextInput>
      <Text style={styles.label}>Password:</Text>
      <TextInput
        style={[styles.input, passwordFocused && styles.inputFocused]}
        onFocus={() => setPasswordFocused(true)}
        onBlur={() => setPasswordFocused(false)}
        placeholder="Password"
        secureTextEntry={true}
        placeholderTextColor={dark ? '#9796BF' : '#6F6C90'}
        selectionColor={dark ? '#D9A94A' : '#6F6C90'}>
        
      </TextInput>
      <Pressable
        style={({ pressed }) => [styles.createAccountPressable, pressed && styles.createAccountPressablePressed]}
        onPress={() => {router.push("./demo_page")  }}>
      <Text style={styles.createAccountText}>Sign in</Text>
      </Pressable>
      <Text style={{ color: "#A9A8CE", fontSize: 14, marginTop: 40, textAlign: "center" }}>
        New here? <Text style={{ color: "#D9A94A", fontWeight: "600" }} onPress={() => {router.push("/sign_in")}}>Create an account.</Text>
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
    backgroundColor: "#15171A",
    padding: 20,
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 10,
  },
  logo_wordmark: {
    fontSize: 22,
    fontWeight: 500,
    color: "#D9A94A",
    marginBottom: 12,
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
    marginTop: 30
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
    alignItems: "center"
    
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
});
