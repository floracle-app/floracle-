<h1 align="center">Floracle</h1>
<p align="center"><b>Read your plant's mind.</b><br>An IoT-powered app that monitors plant health and predicts what your plants need.</p>

<p align="center">
<a href="https://github.com/floracle-app/floracle-">Mobile app repo</a> ·
<a href="https://github.com/floracle-app/floracle-api">API repo</a> ·
<a href="https://github.com/floracle-app/arduino-sketches">Hardware</a>
</p>

> CSC 490 Senior Project · Team: Darianne Ramos, Kathleen (Katie) Wims, Sahil Kamal, Muhammad Munim

---

## Contents

1. [Highlights](#highlights)
2. [Overview](#overview)
3. [Technologies](#technologies)
4. [Code on GitHub](#code-on-github)
5. [Setup and installation](#setup-and-installation)
6. [Usage](#usage)
7. [How it works (screens and features)](#how-it-works)
8. [Authors](#authors)
9. [Documentation requirements](#documentation-requirements)
   1. [System access](#1-system-access)
   2. [Full page description](#2-full-page-description)
   3. [User stories](#3-user-stories)
   4. [Sprint retrospectives](#4-sprint-retrospectives)
   5. [Context diagram](#5-context-diagram)
   6. [UML](#6-uml)
   7. [ERD](#7-erd)
   8. [UI interface prototype sketches](#8-ui-interface-prototype-sketches-original)
   9. [Burn down chart](#9-latest-burn-down-chart)
   10. [Completed test plans](#10-completed-test-plans-given-when-then)
   11. [Completed system images](#11-completed-system-images)
   12. [Citations](#12-citations)

---

## Highlights

-  **Live soil and room readings.** A soil sensor in each plant's pot (a *vessel*) reports moisture and temperature, and a room sensor watches the space around your plants (temperature, humidity, light).
-  **Moisture graphs.** Pick 24 hours, 7 days or 30 days and see the ideal moisture band behind your plant's history.
-  **Next watering prediction.** A machine-learning service blends sensor history with local weather to predict your next watering date, with a confidence score.
-  **Mark as watered.** One tap saves a watering event and puts a marker on the graph.
-  **Alerts and push notifications.** Too dry, too wet, too hot or cold, or a sensor that went offline: you see it on Home and get a notification.
-  **Plant identification and Plant Clinic.** Take or pick a photo to identify a plant, or send a leaf photo for a health verdict and a treatment plan.
-  **Discover.** Browse plants by name or by the conditions in your home, and take the quiz that recommends plants and asks how you like to be nudged.

## Overview

Floracle is an IoT-powered app that monitors plant health and predicts what your plants need. Most plant care comes down to guessing: is the soil dry, is the room too dark, did I already water this? Floracle replaces the guessing with real readings from the pot and the room, and tells you what to do about them.

**Sensors.** We started with a soil sensor in each plant's pot (we call it a vessel) that reports moisture and temperature, and a room sensor that keeps an eye on the space around the plants (temperature, humidity and light). The sensors are built on an Arduino Nano ESP32 with a capacitive soil moisture sensor, a DS18B20 temperature probe, an AHT20 temperature and humidity sensor and a VEML7700 light sensor. You pair a sensor from the app over Bluetooth, choose its Wi-Fi network, and can calibrate its dry and wet values and change how often it sends readings.

**Backend.** Those readings flow into our Spring Boot API and Postgres database (hosted on Supabase). Accounts use Supabase Auth, including sign-in with Google. The API stores each user's zones, vessels and plants, sensor readings, alerts, watering events, predictions and diagnostic history, and it watches the readings to raise alerts, including when a sensor goes offline.

**The app.** Our React Native (Expo) app starts with Sprout, a friendly guide who asks a few questions about you and your home and how you like to be reminded. After you create an account you set up a zone (a room such as the Living room, with a room photo) and add plant vessels. You can add a plant by taking or picking a photo, which is identified with Pl@ntNet, or by searching its name, and you see the plant's ideal care ranges (from Open Plantbook) before you finish adding it. Home shows local weather for your zip code, your zones and plants with an Oracle face that shows how each plant is doing, and a Needs attention list with a suggested action for each alert.

**Watering and graphs.** Each plant page shows live readings against the plant's ideal range, and a moisture history graph you can switch between 24 hours, 7 days and 30 days, with the ideal band behind it. A Mark as watered button keeps a watering log and puts a marker on the graph. A machine-learning service blends sensor history with local weather (Open-Meteo) to predict the next watering date, and the Next watering card shows whether the plant is on track, needs water soon or needs water now, along with the date, days remaining and a confidence score.

**Alerts and notifications.** Floracle raises alerts when a plant is too dry or too wet, when temperature, light or humidity are outside the plant's range, or when a sensor is offline. You can review them under Alerts and mark them as resolved, and push notifications tell you when something needs attention. In Settings you choose how you like to be nudged: Morning, Evening, Problems only or Off.

**Plant health.** Plant Clinic lets you send a leaf photo (checked with Kindwise plant.health) and get a health verdict with biological, prevention and chemical treatment steps. Each check is saved to the plant's diagnostic history. A second machine-learning screen looks at a plant's sensor telemetry and returns disease risk, stress status, the likely condition and care tips. These models were trained on public Kaggle plant health datasets.

**Discover.** You can browse plants by name or by the conditions in your zone, and take a short quiz that recommends plants for your home and local climate. You can also move a plant to another zone or remove one that has died.

**Our process.** We built Floracle over five sprints with 38 user stories, held a retrospective after every sprint, and tested it with Given, When, Then test cases. All of that documentation is below.

### Floracle Oracle moods

Each plant gets a face that shows at a glance how it is doing.

<table><tr><td align="center"><img src="docs/img/screens/oracle-face-thriving.png" width="150" alt="thriving"><br><sub>Thriving</sub></td><td align="center"><img src="docs/img/screens/oracle-face-okay.png" width="150" alt="okay"><br><sub>Okay</sub></td><td align="center"><img src="docs/img/screens/oracle-face-care.png" width="150" alt="care"><br><sub>Needs care</sub></td><td align="center"><img src="docs/img/screens/oracle-face-urgent.png" width="150" alt="urgent"><br><sub>Urgent</sub></td></tr></table>

## Technologies

| Layer | What we used |
|---|---|
| Mobile app | Expo (SDK 57), React Native, Expo Router, TypeScript, Expo push notifications, Ionicons |
| API | Java, Spring Boot, Maven wrapper (`./mvnw`) |
| Database and auth | PostgreSQL on Supabase, Supabase Auth with Google OAuth 2.0 |
| Machine learning | Python service with scikit-learn and MobileNetV3-Small (watering forecasts, sensor stress, disease risk, leaf health) |
| Plant and weather data | Open Plantbook, Open-Meteo, Pl@ntNet, Kindwise plant.health, US Census zip code data |
| Hardware | Arduino Nano ESP32, capacitive soil moisture sensor, DS18B20 temperature probe, VEML7700 light sensor, AHT20 temperature/humidity sensor, 1.69 inch ST7789 display |

Full source list in [Citations](#12-citations).

## Code on GitHub

| Part | Repository |
|---|---|
| Mobile app (Expo / React Native) | https://github.com/floracle-app/floracle- |
| API (Spring Boot / Postgres) | https://github.com/floracle-app/floracle-api |

## Setup and installation

> Never commit secrets. API keys, database passwords and tokens go in local environment files that are ignored by git. Share them privately.

### Mobile app

```bash
git clone https://github.com/floracle-app/floracle-.git
cd floracle-
npm install
npx expo start        # add -c to clear the cache if something looks stale
```

Then press `i` for the iOS simulator, `a` for the Android emulator, or scan the QR code with Expo Go on a phone.

In the app, open the **Server** screen and set the API host. The default is `localhost:8080`, which works when the API runs on the same computer as the simulator. A physical phone needs the computer's network address or the hosted API address instead.

### API

```bash
git clone https://github.com/floracle-app/floracle-api.git
cd floracle-api
./mvnw spring-boot:run
```

The API reads its database connection and third-party keys from environment variables or a local properties file that is not committed. Ask the team for the values. Alert delivery hours are configurable (`floracle.alerts.morning-hour`, default 8, and `floracle.alerts.evening-hour`, default 18, in the America/New_York time zone).

## Usage

1. Open the app and meet Sprout, who walks you through a short onboarding quiz about your home and how you like to be reminded.
2. Create an account or sign in.
3. Create your first **zone** (a room such as Living room) and add a **plant vessel**, either by scanning a photo of the plant or by searching its name.
4. Pair a sensor over Bluetooth, choose the Wi-Fi network, and (optionally) calibrate the dry and wet values.
5. Watch **Home** for plants that need attention, open a plant for its moisture history and next watering date, and tap **Mark as watered** after you water it.
6. Use **Alerts** to review and resolve problems, **Discover** to find new plants, and **Settings** to change reminders and your account.

## How it works

### Register and onboarding

Sprout welcomes you, asks what you want out of Floracle, and asks how you want to be reminded. Then you create an account.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/01-sprout-welcome.png" width="170" alt="Sprout welcome"><br><sub>Sprout welcome</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/02-onboarding-goal.png" width="170" alt="Onboarding: your goal"><br><sub>Onboarding: your goal</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/03-onboarding-reminders.png" width="170" alt="Onboarding: reminders"><br><sub>Onboarding: reminders</sub></td>
</tr></table>

### Login

Sign in with email and password or with Google. Your plants load from your account, and you stay signed in when you close the app.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/06-sign-in-welcome.png" width="170" alt="Sign in"><br><sub>Sign in</sub></td>
</tr></table>

### Zones, vessels and adding a plant

Create a zone (Living room, Kitchen, Bedroom, Office or your own), then add a plant vessel. You can scan a plant with a photo or search by name and see its ideal conditions before you finish adding it.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/04-create-first-zone.png" width="170" alt="Create your first zone"><br><sub>Create your first zone</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/05-add-vessel.png" width="170" alt="Add a plant vessel"><br><sub>Add a plant vessel</sub></td>
</tr></table>

### Home dashboard

Home shows local weather, your zones and plants with their status, and a **Needs attention** list with a suggested action for each alert.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/07-home-dashboard.png" width="170" alt="Home dashboard"><br><sub>Home dashboard</sub></td>
</tr></table>

### Plant page, moisture history and watering

The plant page shows live readings, the **Next watering** card (On track, Water soon or Water now, with the date, days remaining and confidence) and the moisture history graph with 24h, 7d and 30d views. **Mark as watered** saves a watering event and puts a marker on the graph.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/08-plant-page.png" width="170" alt="Plant page"><br><sub>Plant page</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/09-watering-and-moisture-history.png" width="170" alt="Watering and moisture history"><br><sub>Watering and moisture history</sub></td>
</tr></table>

### Diagnostics (Plant Clinic)

Send a leaf photo to get a health verdict with biological, prevention and chemical steps. Each check is saved to the plant's diagnostic history.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/10-diagnostics.png" width="170" alt="Diagnostics"><br><sub>Diagnostics</sub></td>
</tr></table>

### Alerts and notifications

Floracle raises alerts for low or high moisture, temperature, light or humidity, and when a sensor goes offline. Open **Alerts** to see them and tap **Mark as resolved**. Push notifications tell you when something needs attention.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/11-alerts.png" width="170" alt="Alerts"><br><sub>Alerts</sub></td>
</tr></table>

### Zones and room readings

A zone shows its room sensor readings (temperature, humidity, light) and the plants inside it.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/12-zone-readings.png" width="170" alt="Zone readings"><br><sub>Zone readings</sub></td>
</tr></table>

### Discover

Browse plants by name or by the conditions in your zone, and take the quiz for recommendations.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/13-discover.png" width="170" alt="Discover"><br><sub>Discover</sub></td>
</tr></table>

### App tour

The first-run tour walks through care, diagnostics, Discover and Settings.

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/14-tour-care.png" width="170" alt="Tour: care"><br><sub>Tour: care</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/15-tour-diagnostics.png" width="170" alt="Tour: diagnostics"><br><sub>Tour: diagnostics</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/16-tour-discover.png" width="170" alt="Tour: discover"><br><sub>Tour: discover</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/17-tour-settings.png" width="170" alt="Tour: settings"><br><sub>Tour: settings</sub></td>
</tr></table>

### Settings

Settings holds your profile, alert notifications, watering reminders (Morning, Evening, Problems only, Off), sensor devices (pairing, Wi-Fi, calibration, send interval) and sign out.

### Sensors

A soil sensor in each vessel and a room sensor per zone connect to the app over Bluetooth, then send readings over Wi-Fi to the API.

<table><tr>
<td align="center"><img src="docs/img/diagrams/wiring-vessel.png" width="380" alt="Vessel sensor wiring"><br><sub>Vessel (soil) sensor wiring</sub></td>
<td align="center"><img src="docs/img/diagrams/wiring-zone.png" width="380" alt="Zone sensor wiring"><br><sub>Zone (room) sensor wiring</sub></td>
</tr></table>

## Authors

| Name | Main areas |
|---|---|
| **Darianne Ramos** | Alerts and notifications, plant browsing, plant quiz, delete plant, watering UI and moisture graph, watering prediction |
| **Kathleen (Katie) Wims** | Sensors and pairing, sensor readings, weather, backend connection |
| **Sahil Kamal** | Dashboard, graphs, plant inventory, UI |
| **Muhammad Munim** | Sign-in and accounts, plant catalog, Sprout onboarding, App walkthrough, plant identification and health checks, add-plant wizard, UI, add zone wizard, Weather, App-wide frontend: Theme, Design System, Navigation, Auth & Security, vessel and zone parameters UI, external APIs: Open-Meteo, Plant Health by Kindwise, Open Plantbook, iNaturalist, Pl@antNet |

Who built each user story is listed in [User stories](#3-user-stories).

---

# Documentation requirements

## 1. System access

**Hosted API:** Provided separately in the Brightspace Dropbox submission (kept out of this repository for privacy).

**Mobile app (testing)**

1. Install Node.js and run `npm install` in the app repo (see [Setup](#setup-and-installation)).
2. Run `npx expo start`.
3. Run the app in an emulator or simulator (tested with Android Studio Pixel emulator and Xcode iOS Simulator). A physical phone with Expo Go or Web (`w`) also works.
4. On the Sign in screen, tap **Server settings** at the bottom (also reachable under **Settings -> Server**), enter the hosted **Backend address** provided in the Brightspace submission, tap **Test connection**, and tap **Save**.
5. Sensors are optional for a quick test. A development build has a **Mock sensor data** switch in Settings that shows simulated readings.

**Test accounts**

The instructor can create a new account directly from **Create an account** (or **Continue with Google**), or use the test account provided in Brightspace Dropbox:

| User id / email | Password | Notes |
|---|---|---|
| Shared in Brightspace Dropbox | Shared in Brightspace Dropbox | Kept out of GitHub; new accounts can also be created in the app |

## 2. Full page description

Floracle is an IoT-powered app that monitors plant health and predicts what your plants need. Most plant care comes down to guessing: is the soil dry, is the room too dark, did I already water this? Floracle replaces the guessing with real readings from the pot and the room, and tells you what to do about them.

**Sensors.** We started with a soil sensor in each plant's pot (we call it a vessel) that reports moisture and temperature, and a room sensor that keeps an eye on the space around the plants (temperature, humidity and light). The sensors are built on an Arduino Nano ESP32 with a capacitive soil moisture sensor, a DS18B20 temperature probe, an AHT20 temperature and humidity sensor and a VEML7700 light sensor. You pair a sensor from the app over Bluetooth, choose its Wi-Fi network, and can calibrate its dry and wet values and change how often it sends readings.

**Backend.** Those readings flow into our Spring Boot API and Postgres database (hosted on Supabase). Accounts use Supabase Auth, including sign-in with Google. The API stores each user's zones, vessels and plants, sensor readings, alerts, watering events, predictions and diagnostic history, and it watches the readings to raise alerts, including when a sensor goes offline.

**The app.** Our React Native (Expo) app starts with Sprout, a friendly guide who asks a few questions about you and your home and how you like to be reminded. After you create an account you set up a zone (a room such as the Living room, with a room photo) and add plant vessels. You can add a plant by taking or picking a photo, which is identified with Pl@ntNet, or by searching its name, and you see the plant's ideal care ranges (from Open Plantbook) before you finish adding it. Home shows local weather for your zip code, your zones and plants with an Oracle face that shows how each plant is doing, and a Needs attention list with a suggested action for each alert.

**Watering and graphs.** Each plant page shows live readings against the plant's ideal range, and a moisture history graph you can switch between 24 hours, 7 days and 30 days, with the ideal band behind it. A Mark as watered button keeps a watering log and puts a marker on the graph. A machine-learning service blends sensor history with local weather (Open-Meteo) to predict the next watering date, and the Next watering card shows whether the plant is on track, needs water soon or needs water now, along with the date, days remaining and a confidence score.

**Alerts and notifications.** Floracle raises alerts when a plant is too dry or too wet, when temperature, light or humidity are outside the plant's range, or when a sensor is offline. You can review them under Alerts and mark them as resolved, and push notifications tell you when something needs attention. In Settings you choose how you like to be nudged: Morning, Evening, Problems only or Off.

**Plant health.** Plant Clinic lets you send a leaf photo (checked with Kindwise plant.health) and get a health verdict with biological, prevention and chemical treatment steps. Each check is saved to the plant's diagnostic history. A second machine-learning screen looks at a plant's sensor telemetry and returns disease risk, stress status, the likely condition and care tips. These models were trained on public Kaggle plant health datasets.

**Discover.** You can browse plants by name or by the conditions in your zone, and take a short quiz that recommends plants for your home and local climate. You can also move a plant to another zone or remove one that has died.

**Our process.** We built Floracle over five sprints with 38 user stories, held a retrospective after every sprint, and tested it with Given, When, Then test cases. All of that documentation is below.

## 3. User stories

38 user stories. Sprint colours match our user stories document: 🟩 Sprint 1, 🟨 Sprint 2, 🟦 Sprint 3, 🟥 Sprints 4 and 5.

| Sprint | Stories |
|---|---|
| 🟩 Sprint 1 | 7 |
| 🟨 Sprint 2 | 12 |
| 🟦 Sprint 3 | 7 |
| 🟥 Sprints 4 and 5 | 12 |

### All stories: who implemented them and when

| # | User story | Implemented by | Sprint iteration | Status |
|---|---|---|---|---|
| 1 | Create an account to store my info | Katie, Sahil, Muhammad | 🟨 Sprint 2 | Completed |
| 2 | Log in to reach the Floracle dashboard | Katie, Sahil, Muhammad | 🟩 Sprint 1 | Completed |
| 3 | Account settings page (notifications, storage, layout) | Darianne, Sahil, Muhammad | 🟦 Sprint 3 | Completed |
| 4 | Keep an inventory of my plants | Katie, Sahil, Muhammad | 🟨 Sprint 2 | Completed |
| 5 | Keep an inventory of my plant vessels | Katie, Sahil, Muhammad | 🟨 Sprint 2 | Completed |
| 6 | Keep an inventory of my plant zones | Katie, Sahil, Muhammad | 🟨 Sprint 2 | Completed |
| 7 | Dashboard showing which plants need attention | Sahil, Muhammad | 🟨 Sprint 2 | Completed |
| 8 | Open a vessel from the dashboard and adjust it | Katie, Muhammad | 🟩 Sprint 1 | Completed |
| 9 | See status and ideal range for vessel and zone values | Muhammad | 🟩 Sprint 1 | Completed |
| 10 | Open a zone and adjust its variables | Katie, Muhammad | 🟨 Sprint 2 | Completed |
| 11 | Vessel sensors send readings automatically | Katie | 🟩 Sprint 1 | Completed |
| 12 | Zone sensors send readings automatically | Katie | 🟨 Sprint 2 | Completed |
| 13 | View historical graphs of vessel and zone data | Darianne, Sahil | 🟦 Sprint 3 | Completed |
| 14 | Adjust the timeframe and variables on graphs | Darianne, Sahil | 🟦 Sprint 3 | Completed |
| 15 | Predict my watering schedule from history | Darianne, Sahil | 🟦 Sprint 3 | Completed |
| 16 | Add, edit or remove plants from my collection | Darianne, Sahil | 🟨 Sprint 2 | Completed |
| 17 | Push notifications when a plant or sensor needs attention | Darianne | 🟥 Sprint 4–5 | Completed |
| 18 | Identify a plant from a photo | Muhammad | 🟥 Sprint 4–5 | Completed |
| 19 | Browse plants that meet specified conditions | Darianne | 🟥 Sprint 4–5 | Completed |
| 20 | Plant recommendations from my zone and local climate | Darianne | 🟥 Sprint 4–5 | Completed |
| 21 | Dashboard of all my paired sensors | Katie | 🟦 Sprint 3 | Completed |
| 22 | Start sensor pairing from the app | Katie | 🟦 Sprint 3 | Completed |
| 23 | Add and remove sensors from the app | Katie | 🟦 Sprint 3 | Completed |
| 24 | Recalibrate my sensors from the app | Katie | 🟥 Sprint 4–5 | Completed |
| 25 | Mark a plant as watered and see it on the graph | Darianne | 🟥 Sprint 4–5 | Completed |
| 26 | See local weather conditions from my zip code | Katie | 🟥 Sprint 4–5 | Completed |
| 27 | Find out what is wrong with a plant from a photo | Muhammad | 🟥 Sprint 4–5 | Completed |
| 28 | Remove dead plants from my dashboard | Darianne | 🟥 Sprint 4–5 | Completed |
| 29 | See alerts and resolve them manually | Darianne | 🟥 Sprint 4–5 | Completed |
| 30 | Stay signed in when I close the app | Muhammad | 🟥 Sprint 4–5 | Completed |
| 31 | Load my plants from my account on any phone | Muhammad | 🟥 Sprint 4–5 | Completed |
| 32 | Add a plant with a step-by-step setup wizard | Muhammad | 🟨 Sprint 2 | Completed |
| 33 | See a plant's ideal conditions before I finish adding it | Muhammad | 🟨 Sprint 2 | Completed |
| 34 | Answer a short onboarding so Floracle fits my home | Muhammad | 🟨 Sprint 2 | Completed |
| 35 | Pick a gallery photo and crop it to scan a plant | Muhammad | 🟩 Sprint 1 | Completed |
| 36 | Get a treatment plan after a health check | Muhammad | 🟩 Sprint 1 | Completed |
| 37 | See my past health checks for a plant | Muhammad | 🟩 Sprint 1 | Completed |
| 38 | Pick a room type with a photo when I create a zone | Muhammad | 🟨 Sprint 2 | Completed |

### Stories by sprint

#### 🟩 Sprint 1

| # | Story | Developers |
|---|---|---|
| 2 | Log in to reach the Floracle dashboard | Katie, Sahil, Muhammad |
| 8 | Open a vessel from the dashboard and adjust it | Katie, Muhammad |
| 9 | See status and ideal range for vessel and zone values | Muhammad |
| 11 | Vessel sensors send readings automatically | Katie |
| 35 | Pick a gallery photo and crop it to scan a plant | Muhammad |
| 36 | Get a treatment plan after a health check | Muhammad |
| 37 | See my past health checks for a plant | Muhammad |

#### 🟨 Sprint 2

| # | Story | Developers |
|---|---|---|
| 1 | Create an account to store my info | Katie, Sahil, Muhammad |
| 4 | Keep an inventory of my plants | Katie, Sahil, Muhammad |
| 5 | Keep an inventory of my plant vessels | Katie, Sahil, Muhammad |
| 6 | Keep an inventory of my plant zones | Katie, Sahil, Muhammad |
| 7 | Dashboard showing which plants need attention | Sahil, Muhammad |
| 10 | Open a zone and adjust its variables | Katie, Muhammad |
| 12 | Zone sensors send readings automatically | Katie |
| 16 | Add, edit or remove plants from my collection | Darianne, Sahil |
| 32 | Add a plant with a step-by-step setup wizard | Muhammad |
| 33 | See a plant's ideal conditions before I finish adding it | Muhammad |
| 34 | Answer a short onboarding so Floracle fits my home | Muhammad |
| 38 | Pick a room type with a photo when I create a zone | Muhammad |

#### 🟦 Sprint 3

| # | Story | Developers |
|---|---|---|
| 3 | Account settings page (notifications, storage, layout) | Darianne, Sahil, Muhammad |
| 13 | View historical graphs of vessel and zone data | Darianne, Sahil |
| 14 | Adjust the timeframe and variables on graphs | Darianne, Sahil |
| 15 | Predict my watering schedule from history | Darianne, Sahil |
| 21 | Dashboard of all my paired sensors | Katie |
| 22 | Start sensor pairing from the app | Katie |
| 23 | Add and remove sensors from the app | Katie |

#### 🟥 Sprints 4 and 5

| # | Story | Developers |
|---|---|---|
| 17 | Push notifications when a plant or sensor needs attention | Darianne |
| 18 | Identify a plant from a photo | Muhammad |
| 19 | Browse plants that meet specified conditions | Darianne |
| 20 | Plant recommendations from my zone and local climate | Darianne |
| 24 | Recalibrate my sensors from the app | Katie |
| 25 | Mark a plant as watered and see it on the graph | Darianne |
| 26 | See local weather conditions from my zip code | Katie |
| 27 | Find out what is wrong with a plant from a photo | Muhammad |
| 28 | Remove dead plants from my dashboard | Darianne |
| 29 | See alerts and resolve them manually | Darianne |
| 30 | Stay signed in when I close the app | Muhammad |
| 31 | Load my plants from my account on any phone | Muhammad |

### Final backlog

All 38 stories were completed, so no stories remain in the product backlog.

## 4. Sprint retrospectives

Our retrospective boards for each sprint (Keep doing, Start doing, Stop doing, Less of, More of, Action items).

### Sprint 1
<img src="docs/img/retros/sprint-1-retrospective.png" alt="Sprint 1 retrospective" width="900">

### Sprint 2
<img src="docs/img/retros/sprint-2-retrospective.png" alt="Sprint 2 retrospective" width="900">

### Sprint 3
<img src="docs/img/retros/sprint-3-retrospective.png" alt="Sprint 3 retrospective" width="900">

### Sprint 4
<img src="docs/img/retros/sprint-4-retrospective.png" alt="Sprint 4 retrospective" width="900">

### Sprint 5
<img src="docs/img/retros/sprint-5-retrospective.png" alt="Sprint 5 retrospective" width="900">

## 5. Context diagram

<img src="docs/img/diagrams/context-diagram.png" alt="Context diagram" width="900">

## 6. UML

<img src="docs/img/diagrams/uml-class-diagram.png" alt="UML class diagram" width="900">

## 7. ERD

<img src="docs/img/diagrams/erd.png" alt="Entity relationship diagram" width="900">

## 8. UI interface prototype sketches (original)

<img src="docs/img/diagrams/ui-sketches-1.png" alt="Original UI sketches, page 1" width="900">

<img src="docs/img/diagrams/ui-sketches-2.png" alt="Original UI sketches, page 2" width="900">

## 9. Latest burn down chart

<img src="docs/img/diagrams/burn-down-chart.png" alt="Burn down chart" width="900">

## 10. Completed test plans (Given, When, Then)

33 test cases. **Initial in-class testing** was done by another team on 12/09/26 (tester sheet signed "Cyber Guard 2"). Result: 30 passed, 1 failed, 1 crossed out by the tester, and 1 not marked. **Final testing** results go in the last column (still to be filled in by the team).

| # | Group | Given | When | Then | Initial in-class testing | Final testing |
|---|---|---|---|---|---|---|
| 1 | Sign Up | a new user is on the Create Account screen and has entered a valid first name, last name, email, password (8+ characters), and 5-digit zip code | they tap the Create account button | their account is created, they are logged in, and they are taken to the Sprout onboarding intro. | ✅ Pass | _Pending_ |
| 2 | Sign Up | a new user is on the Create Account screen and enters an email that is already registered | they tap the Create account button | an error message states that the account could not be created (check zip code or try a different email), and no new account is created. | ✅ Pass | _Pending_ |
| 3 | Sign Up | a new user is on the Create Account screen and leaves a required field empty or enters a password shorter than 8 characters | they view the Create account button | the Create account button stays disabled and the account is not created. | ✅ Pass | _Pending_ |
| 4 | Onboarding | a new user has just created an account | Sprout onboarding starts | Sprout greets them and walks through the 4 onboarding questions one at a time with illustrated choices (plus Skip). | ✅ Pass | _Pending_ |
| 5 | Onboarding | Sprout is showing a questionnaire question | the user selects an answer choice and taps Continue | their choice is saved and the next question is shown. | ✅ Pass | _Pending_ |
| 6 | Onboarding | a user answers the last onboarding question (reminder preference) | they tap Continue on the final question | their notification preference and nudge time are saved to the backend and they are prompted to create their first zone. | ✅ Pass | _Pending_ |
| 7 | Login | a registered user is on the Sign in screen | they enter a valid email with the wrong password and tap Sign in | an error says "Wrong email or password.", they stay on the Sign in screen, and they cannot access protected data. | ✅ Pass | _Pending_ |
| 8 | Login | a registered user is on the Sign in screen | they enter their correct email and password and tap Sign in | they are taken to Home and see only their own zones and plants. | ✅ Pass | _Pending_ |
| 9 | Login | a user is logged in and on the Settings tab | they tap Sign out | their session, garden state, and local mock toggle are cleared, they return to Sign in, and no account data remains visible. | ✅ Pass | _Pending_ |
| 10 | Weather | a logged-in user has a saved zip code and internet access | they open the Home screen | Home shows the greeting, current temperature, weather condition, feels-like temperature, high, low, humidity, rain chance, UV index, and plant care tip. | ✅ Pass | _Pending_ |
| 11 | Weather | that the signed-in user's temperature unit is Fahrenheit (°F) or Celsius (°C) | weather is displayed on Home | temperatures render in that user's chosen unit (°F or °C). | ✅ Pass | _Pending_ |
| 12 | Weather | that weather was loaded earlier and the weather backend is temporarily unavailable | the user opens Home | cached weather is shown gracefully without crashing. | ✅ Pass | _Pending_ |
| 13 | Weather | that weather has never loaded and the weather service is unreachable | the user opens Home | Home displays "Local weather isn't available right now" while zones and plants continue working. | ❌ Fail — Tester note: everything loaded | _Pending_ |
| 14 | Weather | that the current forecast is rain or a thunderstorm | the user opens Home | the matching rain/storm artwork is shown and the tip advises "Rain on the way. Skip watering outdoor plants." | — Not marked — Currently not raining so hard to tell | _Pending_ |
| 15 | Zones | that a user is creating a new zone | they view the preset location chips | Living room, Kitchen, Bedroom, and Office are offered. | ✅ Pass | _Pending_ |
| 16 | Zones | that a user enters or selects Living room and taps "Save zone without plants" | they return to Home | Living room appears under Zones with its room photo and shows "No plants yet · No sensor" (or "Room sensor"). | ✅ Pass | _Pending_ |
| 17 | Zones | that a zone contains plants | the user taps that zone card on Home | the zone screen opens showing the zone's room readings (if paired) and the list of plants inside that zone. | ✅ Pass | _Pending_ |
| 18 | Browse & Quiz | that a user is adding a plant or on the Discover tab | they search by plant name (2+ characters) or complete the Discover quiz filters | matching plant species with ideal care ranges are returned (with local catalog fallback when offline during search). | ✅ Pass | _Pending_ |
| 19 | Needs Attention | that a sensor reading triggers an active backend alert (such as low moisture, temperature, light, humidity, or sensor offline) | the user opens or refreshes Home | the bell icon shows an alert dot and Needs attention lists the alert with a severity indicator and suggested action. | ✅ Pass | _Pending_ |
| 20 | Needs Attention | that an open alert is shown in Needs attention or Alerts | the user opens Alerts and taps "Mark as resolved" | the alert is marked resolved, moves to the Resolved filter, and leaves Home's Needs attention list. | ✅ Pass | _Pending_ |
| 21 | Needs Attention | that a user has zero unresolved alerts | the user opens Home | Needs attention displays "All set" stating "Nothing needs you right now. Alerts from your sensors show up here." | ✅ Pass | _Pending_ |
| 22 | Sensors | that a Floracle sensor is powered on within Bluetooth range | the user pairs it to a pot or zone | the app connects via BLE, shows pairing confirmation, and begins displaying live soil moisture/temp (pot) or temp/humidity/light (zone), ignoring -127°C unplugged-probe glitches. | ✅ Pass | _Pending_ |
| 23 | Sensors | that a soil sensor is connected under Settings > Sensor devices | the user calibrates dry and wet values (2-step Capture) or updates the send interval | the updated calibration thresholds or send interval save cleanly to the device. | ✅ Pass | _Pending_ |
| 24 | Sensors | that a sensor loses power, Wi-Fi, or moves out of range | the user inspects the sensor or opens alerts | the sensor screen reflects disconnection/waiting status and backend monitoring raises a SENSOR_OFFLINE alert without faking live readings. | ✅ Pass | _Pending_ |
| 25 | Sensors | that a sensor is connected over Bluetooth during pairing and supports Wi-Fi scanning | the Wi-Fi network screen opens | the app lists nearby 2.4 GHz networks with signal/security icons and offers "Other network..." for manual entry. | ✅ Pass | _Pending_ |
| 26 | Watering ML | that a backend-saved plant has readings or botanical watering benchmark data | the user opens its Plant screen or Home tiles | the Next Watering card shows status (On track, Water soon, or Water now), predicted date, days remaining, and confidence %, matching the Home tile badge. | ✅ Pass | _Pending_ |
| 27 | Watering ML | that a plant has soil moisture history | the user switches between 24h, 7d, and 30d or drags along the chart | the moisture graph updates its timeframe, highlights the ideal moisture band, and inspects the selected point. | ✅ Pass | _Pending_ |
| 28 | Watering ML | that a user just watered a saved plant | they tap "Mark as watered" on the Moisture History card | a watering event is saved to the backend, a solid green marker appears on the graph, and the Next Watering ML countdown updates. | ✅ Pass | _Pending_ |
| 29 | Plant Clinic (Photo) | that a saved plant is opened | the user taps "Start a new diagnosis" and submits a leaf photo | the photo is cropped/sent to Plant Clinic, shows the health verdict with Biological/Prevention/Chemical plan steps, and saves the entry to Diagnostic history. | ✅ Pass — Says "couldn't check right now" when the computer went to sleep | _Pending_ |
| 30 | Disease & Stress ML | that a saved plant has sensor telemetry (with optional symptom chip selected) | the user views or runs "Sensor Disease & Stress ML" | the Kaggle ML advisor screens soil/ambient/light telemetry and returns disease risk %, stress status, likely condition, sensor reaction pattern, and care tips. | ✅ Pass | _Pending_ |
| 31 | Manage Plant | that a saved plant is open | the user moves it to another zone via Move to Zone or taps "Delete plant" and confirms | moving updates its zone while keeping readings, and deleting cascades removal of its alerts, predictions, and readings cleanly. | ✅ Pass | _Pending_ |
| 32 | Settings | that a user is signed in and opens Settings | they open Profile, toggle Alert notifications, or tap Watering reminders | Profile displays their own account details, and Alert notifications / Watering reminders (Morning, Evening, Problems only, Off) persist per user via the backend. | ✅ Pass | _Pending_ |
| 33 | Settings (Mock Data) | a dev build with two accounts (Account A and Account B) on the same phone | Account A turns Mock sensor data On, signs out, and Account B signs in | Account A sees simulated sensor readings while logged in, Account B keeps Mock sensor data Off, and neither account's setting affects the other. | ⚠️ Crossed out — Crossed out by the tester. Note on the page: does not have option to add a sensor after you've created a zone or a plant | _Pending_ |

### Scanned test plan pages (initial in-class testing)

<img src="docs/img/tests/test-plan-page-1.jpg" alt="Test plan page 1" width="900">

<img src="docs/img/tests/test-plan-page-2.jpg" alt="Test plan page 2" width="900">

<img src="docs/img/tests/test-plan-page-3.jpg" alt="Test plan page 3" width="900">

## 11. Completed system images

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/01-sprout-welcome.png" width="170" alt="Sprout welcome"><br><sub>Sprout welcome</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/02-onboarding-goal.png" width="170" alt="Onboarding: your goal"><br><sub>Onboarding: your goal</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/03-onboarding-reminders.png" width="170" alt="Onboarding: reminders"><br><sub>Onboarding: reminders</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/04-create-first-zone.png" width="170" alt="Create your first zone"><br><sub>Create your first zone</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/05-add-vessel.png" width="170" alt="Add a plant vessel"><br><sub>Add a plant vessel</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/06-sign-in-welcome.png" width="170" alt="Sign in"><br><sub>Sign in</sub></td>
</tr></table>

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/07-home-dashboard.png" width="170" alt="Home dashboard"><br><sub>Home dashboard</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/08-plant-page.png" width="170" alt="Plant page"><br><sub>Plant page</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/09-watering-and-moisture-history.png" width="170" alt="Watering and moisture history"><br><sub>Watering and moisture history</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/10-diagnostics.png" width="170" alt="Diagnostics"><br><sub>Diagnostics</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/11-alerts.png" width="170" alt="Alerts"><br><sub>Alerts</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/12-zone-readings.png" width="170" alt="Zone readings"><br><sub>Zone readings</sub></td>
</tr></table>

<table><tr>
<td align="center" valign="top"><img src="docs/img/screens/13-discover.png" width="170" alt="Discover"><br><sub>Discover</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/14-tour-care.png" width="170" alt="Tour: care"><br><sub>Tour: care</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/15-tour-diagnostics.png" width="170" alt="Tour: diagnostics"><br><sub>Tour: diagnostics</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/16-tour-discover.png" width="170" alt="Tour: discover"><br><sub>Tour: discover</sub></td>
<td align="center" valign="top"><img src="docs/img/screens/17-tour-settings.png" width="170" alt="Tour: settings"><br><sub>Tour: settings</sub></td>
</tr></table>

## 12. Citations

All pre-written code, utilities, data and libraries we used:

| Source | Used for | Link |
|---|---|---|
| Open Plantbook | Plant care ranges (ideal moisture, temperature, light, humidity) | https://open.plantbook.io |
| Open-Meteo | Local weather and forecast, also used by the watering prediction | https://open-meteo.com |
| Pl@ntNet | Identifying a plant from a photo | https://my.plantnet.org |
| Kindwise plant.health | Diagnosing a plant's health from a leaf photo | https://kindwise.com |
| Supabase (Auth, Postgres) and Google OAuth 2.0 | Sign-in, account storage and the database | https://supabase.com, https://cloud.google.com |
| Spring Boot | REST API framework | https://spring.io |
| PostgreSQL (on Supabase) | Database | https://www.postgresql.org |
| Expo, React Native, Expo Router | Mobile app framework, navigation, push notifications | https://expo.dev |
| Ionicons via `@expo/vector-icons` | Icons in the app | https://expo.dev |
| Python, scikit-learn, MobileNetV3-Small | Machine-learning service (watering forecasts, sensor stress, disease risk, leaf health) | https://scikit-learn.org |
| Kaggle: `ziya07/plant-health-data` | Training data for sensor stress and disease risk | https://www.kaggle.com/datasets/ziya07/plant-health-data |
| Kaggle: `turakut/plant-disease-classification` | Training data for leaf disease classification | https://www.kaggle.com/datasets/turakut/plant-disease-classification |
| Kaggle: `gauravsaklani00/indoor-plant-leaf-health-dataset` (CC BY-SA 4.0) | Indoor leaf health training data | https://www.kaggle.com/datasets/gauravsaklani00/indoor-plant-leaf-health-dataset |
| Kaggle: `tarieretimitimi/houseplant-health-classification-dataset` (CC BY-SA 4.0) | Houseplant health training data | https://www.kaggle.com/datasets/tarieretimitimi/houseplant-health-classification-dataset |
| IoT soil moisture telemetry (Kaggle) | Watering prediction training data | https://www.kaggle.com |
| US Census Bureau zip code data | Zip code to location | https://www.census.gov |
| Arduino Nano ESP32, capacitive soil moisture sensor, DS18B20 temperature probe, VEML7700 light sensor, AHT20 temperature/humidity sensor, 1.69 inch ST7789 display | Sensor hardware | Manufacturer datasheets |
| Fredoka and Nunito (Google Fonts) | Fonts on the project poster board | https://fonts.google.com |

---

<p align="center">Made by the Floracle team 🌿</p>
