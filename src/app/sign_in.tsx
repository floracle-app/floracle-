import { router } from "expo-router";
import { Text, View } from "react-native";
export default function SignIn() {
    return(
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#16173A", padding: 20 }}>
        <Text onPress ={()=>{router.back()}}style={{ color: "white", fontSize: 32, marginBottom: 20, fontFamily: "IBM Plex Sans", fontWeight: "600", textAlign: "center", marginTop: 32 }}>
        Go Back
        </Text>
        <Text style={{ color: "white", fontSize: 32, marginBottom: 20, fontFamily: "IBM Plex Sans", fontWeight: "600", textAlign: "center", marginTop: 32 }}>
                Meow!
        </Text>
        </View> 
    )
}