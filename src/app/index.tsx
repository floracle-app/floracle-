// import { Image, ScrollView, StyleSheet, Text, View } from "react-native";

// export default function Index() {
//   return (
//     <ScrollView style={styles.container} contentContainerStyle = {styles.contentContainer}>
//       <Image style={styles.plant_image} source={require("../../assets/images/spider_plant.jpg")}></Image>
//       <View style={styles.plantDetails}>
//         <Text style={styles.plantLocation}>Windowsill</Text>
//         <Text style={styles.plantName}>Spider Plant</Text>
//         <Text style={styles.plantSpecies}>Chlorophytum comosum</Text>
//       </View>

//       <View style={styles.soilMoistureCard}>
//             <Text style={styles.text}>Soil Moisture</Text>
//       </View>

//     </ScrollView>
//   );
// }

// const styles = StyleSheet.create({
//   soilMoistureCard: {
//     marginTop: 20,
//     padding: 16,
//     backgroundColor: "#1E1E1E",
//     borderRadius: 15,
//     alignItems: "center",
//   },

//   container: {
//     flex: 1,
//     backgroundColor: "#15171A",
//     padding: 16,
//   },
//   text: {
//     color: "white",
//     fontSize: 24,
//     fontWeight: "600",
//   },
//   plant_image: {
//     width: 360,
//     height: 330,
//     marginTop: 50,
//     borderRadius: 30,
//     alignSelf: "center",
//   },
//   contentContainer: {
//     alignItems: "stretch",
//     justifyContent: "center",
//   },
//   plantDetails: {
//     marginTop: 20,
//     alignItems: "flex-start",
//   },
//   plantLocation: {
//   color: "#8B93A6", // muted blue-gray, matches "Windowsill" in your screenshot
//   fontSize: 14,
//   fontWeight: "500",
// },
// plantName: {
//   color: "white",
//   fontSize: 28,
//   fontWeight: "600",
// },
// plantSpecies: {
//   color: "#8B93A6",
//   fontSize: 15,
//   fontStyle: "italic",
// },
// });
import { BitcountGridDouble_500Medium, useFonts } from "@expo-google-fonts/bitcount-grid-double";
import { IMFellEnglish_400Regular } from "@expo-google-fonts/im-fell-english";
import { IMFellEnglishSC_400Regular } from "@expo-google-fonts/im-fell-english-sc";
import { router } from "expo-router";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, TextInput, useColorScheme, View } from "react-native";

export default function Index() {
  const [logoFont] = useFonts({
    BitcountGridDouble_500Medium,
    IMFellEnglish_400Regular,
    IMFellEnglishSC_400Regular,
  });
  const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [emailFocused, setEmailFocused] = useState(false);
const [passwordFocused, setPasswordFocused] = useState(false);
const dark = useColorScheme() === "dark";

  return (      
      <View style={styles.container}>
      <Image style={styles.logo} source={require("../../assets/images/floracle_logo.png")}></Image>
      <Text style={styles.logo_wordmark}>Floracle </Text>

       <Text style={{ color: "white", fontSize: 32, marginBottom: 20, fontFamily: "IBM Plex Sans", fontWeight: "500", textAlign: "center", marginTop: 32 }}>
        Plants tell{"\n"}what they need
      </Text>
      <Text style={{ fontFamily: "IBM Plex Sans", color: "#A9A8CE", fontSize: 18, marginBottom: 20, textAlign: "center" }}>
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
        placeholderTextColor={dark ? '#9796BF' : '#6F6C90'}
        selectionColor={dark ? '#D9A94A' : '#6F6C90'}>
      </TextInput>
      <Text style={styles.label}>Password:</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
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
        onPress={() => {if(email=== "test@floracle.com" && password === "floracle") { router.push("./demo_page") }
        else{
          alert("Invalid email or password");
        } }}>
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
    alignItems: "center",
    color: "white"
    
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
