import { Image, StyleSheet, Text, View } from "react-native";

export default function DemoPage() {
  return (
    <View style={styles.container}>
      <Image style={styles.plant_image} source={require("../../assets/images/spider_plant.jpg")}></Image>
      <Text style={styles.text}>Demo Page </Text>
    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#15171A",
  },
  text: {
    color: "white",
    fontSize: 24,
    fontWeight: "600",
  },
  plant_image: {
    width: 100,
    height: 100,
    marginBottom: 20,
  }
});