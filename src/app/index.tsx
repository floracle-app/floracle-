import { Pressable, StyleSheet, Text, View } from "react-native";

export default function Index() {
  return (
    <View style={styles.container}>
      <Text>Muhammad Munim, Hello </Text>
      <Pressable
        style={({ pressed }) => [styles.pressable, pressed && styles.pressablePressed]}
        onPress={() => alert("Hello World!")}
      >
        <Text>Press Me</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressable: {
    backgroundColor: "lightgray",
    borderRadius: 12,
    padding: 10,
    margin: 10,
  },
  pressablePressed: {
    backgroundColor: "gray",
  },
});
