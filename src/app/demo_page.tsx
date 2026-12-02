import { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { D } from "../Components/dashTheme";

export default function Index() {
  const barCount = 30;
  const barArray = Array.from({ length: barCount }, (_, i) => i);
  const idealMin = 50;
  const idealMax = 80;
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [moisture, setMoisture] = useState(12);
  const [previousMoisture, setPreviousMoisture] = useState(0);
  // useEffect(() => {
  //   const fetchMoisture = async () => {
  //     try {
  //       const response = await fetch(
  //         "https://floracle-api.bewimsical.com/zone/getData/1",
  //       );
  //       const data = await response.json();
  //       if (!data.length) return;

  //       const sorted = [...data].sort(
  //         (a, b) =>
  //           new Date(b.valTimestamp).getTime() -
  //           new Date(a.valTimestamp).getTime(),
  //       );
  //       const latestReading = sorted[0];
  //       const olderReading = sorted[1] ?? sorted[0];

  //       setPreviousMoisture(olderReading.convertedValue);
  //       setMoisture(latestReading.convertedValue);
  //       setLastUpdated(new Date(latestReading.valTimestamp));
  //     } catch (error) {
  //       console.error("Failed to fetch moisture:", error);
  //     }
  //   };

  //   fetchMoisture();
  //   const interval = setInterval(fetchMoisture, 5000);

  //   return () => clearInterval(interval);
  // }, []);
  // I used this block of the code to test how ui updates as data is received LIVE
  useEffect(() => {
    const interval = setInterval(() => {
      const randomNumber = Math.floor(Math.random() * 100);
      setPreviousMoisture(moisture);
      setMoisture(randomNumber);
      setLastUpdated(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, [moisture]);
  const status = getMoistureStatus(moisture, idealMin, idealMax);
  function getMoistureStatus(
    moisture: number,
    idealMin: number,
    idealMax: number,
  ) {
    if (moisture < idealMin) {
      return {
        label: "Thirsty",
        color: D.red,
        message: `Below its ideal range. Water me !.`,
      };
    }
    if (moisture > idealMax) {
      return {
        label: "Overwatered",
        color: D.blue,
        message: `Above its ideal range. Let it dry out a bit.`,
      };
    }
    return {
      label: "Well watered",
      color: D.green,
      message: "Inside the ideal range. Nothing to do.",
    };
  }
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
    >
      <Image
        style={styles.plant_image}
        source={require("../../assets/images/spider_plant.jpg")}
      ></Image>
      <View style={styles.plantDetails}>
        <Text style={styles.plantLocation}>Windowsill</Text>
        <Text style={styles.plantName}>Spider Plant</Text>
        <Text style={styles.plantSpecies}>Chlorophytum comosum</Text>
      </View>

      <View style={styles.soilMoistureCard}>
        <View style={styles.soilMoistureCardHeader}>
          <Text style={styles.text}>Soil moisture</Text>

          <View style={styles.statusContainer}>
            <View
              style={[
                styles.statusIndicator,
                { backgroundColor: status.color },
              ]}
            />
            <Text style={[styles.statusText, { color: status.color }]}>
              {status.label}
            </Text>
          </View>
        </View>
        <View style={styles.soilMoisturePercentageRow}>
          <Text style={styles.moistureNumber}>
            {moisture}
            <Text style={styles.moisturePercentage}>%</Text>
          </Text>
          <View style={{ marginTop: 20 }}>
            <Text style={styles.percentageDifference}>
              {moisture - previousMoisture > 0
                ? `+${moisture - previousMoisture}%`
                : `${moisture - previousMoisture}%`}
            </Text>
            <Text
              style={{
                color: "grey",
                fontSize: 14,
                fontWeight: "300",
                alignSelf: "flex-end",
              }}
            >
              since last reading
            </Text>
          </View>
        </View>
        <View style={styles.barWrapper}>
          {barArray.map((item) => {
            const barThreshold = (item / barCount) * 100;
            const isFilled = barThreshold <= moisture;
            return (
              <View
                key={item}
                style={[
                  styles.bar,
                  {
                    backgroundColor: isFilled
                      ? status.color
                      : barThreshold >= idealMin && barThreshold < idealMax
                        ? D.band
                        : D.track,
                  },
                ]}
              ></View>
            );
          })}
          <View
            style={[
              styles.idealBracket,
              { left: `${idealMin}%`, width: `${idealMax - idealMin}%` },
            ]}
          />
          <Text
            style={[
              styles.rangeLabelIdeal,
              { left: `${(idealMin + idealMax) / 2}%` },
            ]}
            numberOfLines={1}
          >
            Ideal {idealMin}–{idealMax}%
          </Text>
        </View>
        <View style={styles.rangeLabels}>
          <Text style={styles.rangeLabelSide}>0</Text>
          <Text style={styles.rangeLabelSide}>100</Text>
        </View>

        <Text style={styles.idealRangeText}>
          {moisture >= idealMin && moisture <= idealMax
            ? "Within Ideal Range, nothing to do."
            : "Outside Ideal Range, take action."}
        </Text>
        <View style={styles.divider}></View>
        <View style={styles.soilMoistureFooter}>
          <View
            style={{
              width: 10,
              height: 10,
              backgroundColor: "yellow",
              borderRadius: 5,
            }}
          ></View>
          <Text style={[styles.text, { color: "grey", marginLeft: -20 }]}>
            Last updated:{" "}
            {lastUpdated.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
          <Text style={[styles.text, { color: "grey" }]}>Sensor 01</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  soilMoistureCard: {
    marginTop: 20,
    padding: 20,
    backgroundColor: D.card,
    borderRadius: 20,
    height: 340,
    flexDirection: "column",
  },

  container: {
    flex: 1,
    backgroundColor: D.bg,
    padding: 26,
  },
  text: {
    color: "white",
    fontSize: 15,
    fontWeight: "500",
    alignSelf: "flex-start",
    fontFamily: "sans-serif",
  },
  plant_image: {
    width: 340,
    height: 320,
    marginTop: 50,
    borderRadius: 30,
    alignSelf: "center",
  },
  contentContainer: {
    alignItems: "stretch",
    justifyContent: "center",
  },
  plantDetails: {
    marginTop: 20,
    alignItems: "flex-start",
  },
  plantLocation: {
    color: D.sub,
    fontSize: 14,
    fontWeight: "500",
  },
  plantName: {
    color: "white",
    fontSize: 28,
    fontWeight: "600",
  },
  plantSpecies: {
    color: D.sub,
    fontSize: 15,
    fontStyle: "italic",
  },
  soilMoistureCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: D.green,
    marginRight: 8,
  },
  statusText: {
    color: "white",
    fontSize: 16,
  },
  moisturePercentage: {
    color: "grey",
    fontSize: 32,
    fontWeight: "600",
  },
  soilMoisturePercentageRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  moistureNumber: {
    color: "white",
    fontSize: 80,
    fontWeight: "300",
  },
  percentageDifference: {
    color: "white",
    fontSize: 16,
    fontWeight: "300",
    alignSelf: "flex-end",
  },
  bar: {
    width: 6,
    height: 45,
    backgroundColor: D.green,
    marginHorizontal: 2,
    borderRadius: 8,
  },
  rangeLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  rangeLabelSide: {
    color: D.sub,
    fontSize: 13,
  },
  rangeLabelIdeal: {
    position: "absolute",
    bottom: -38,
    width: 150,
    marginLeft: -75,
    color: D.primary,
    fontSize: 11,
    fontWeight: "500",
    textAlign: "center",
    overflow: "visible",
  },
  barWrapper: {
    position: "relative",

    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  idealBracket: {
    position: "absolute",
    bottom: -20,
    height: 12,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: D.primary,
  },
  idealRangeText: {
    color: D.sub,
    fontSize: 15,
    fontWeight: "400",
    alignSelf: "flex-start",
    marginTop: 24,
    fontFamily: "IBM Plex Sans",
  },
  divider: {
    height: 0.17,
    backgroundColor: D.sub,
    marginVertical: 16,
    marginTop: 26,
    width: "100%",
    alignSelf: "center",
  },
  soilMoistureFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
    alignItems: "center",
  },
});
