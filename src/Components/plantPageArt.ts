// Artwork for the plant (readings) screen, from assets/plant_readings_page.
// The icons are drawn in their reading's colour already, so they are shown as-is.
export const ART = {
  back: require("../../assets/plant_readings_page/button_back.png"),
  settings: require("../../assets/plant_readings_page/icon_settings.png"),
  pin: require("../../assets/plant_readings_page/icon_location_pin.png"),
  caret: require("../../assets/plant_readings_page/icon_dropdown_caret.png"),
  chevron: require("../../assets/plant_readings_page/icon_chevron.png"),
  soil: require("../../assets/plant_readings_page/icon_soil_moisture.png"),
  calendar: require("../../assets/plant_readings_page/icon_calendar.png"),
  environment: require("../../assets/plant_readings_page/icon_environment.png"),
  temperature: require("../../assets/plant_readings_page/icon_temperature.png"),
  humidity: require("../../assets/plant_readings_page/icon_humidity.png"),
  light: require("../../assets/plant_readings_page/icon_light.png"),
  sensor: require("../../assets/plant_readings_page/icon_plant_sensor.png"),
  leafBranch: require("../../assets/plant_readings_page/deco_leaf_branch_top_left.png"),
  leaves: require("../../assets/plant_readings_page/deco_leaves_bottom_right.png"),
  sproutDoctor: require("../../assets/plant_readings_page/sprout_doctor.png"),
  sproutCheerful: require("../../assets/plant_readings_page/sprout_cheerful.png"),
  sproutCalendar: require("../../assets/plant_readings_page/sprout_calendar.png"),
};

// Width / height of each picture, so they are drawn at the right shape.
export const RATIO = {
  back: 77 / 76,
  settings: 60 / 62,
  pin: 50 / 58,
  caret: 46 / 28,
  chevron: 37 / 54,
  soil: 57 / 59,
  calendar: 63 / 60,
  environment: 64 / 61,
  temperature: 41 / 64,
  humidity: 50 / 61,
  light: 76 / 72,
  sensor: 69 / 63,
  leafBranch: 227 / 186,
  leaves: 234 / 108,
  sproutDoctor: 309 / 403,
  sproutCheerful: 300 / 391,
  sproutCalendar: 267 / 252,
} as const;
