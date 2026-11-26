/*
 * SDEV257 Module 04 Assignment: Geo-location
 * Author: Andrii Saveliev
 *
 * This app uses the phone GPS to find the user's position,
 * shows it on a map, and marks one nearby restaurant.
 * Based on chapter 21 ("Geolocation and Maps") of the textbook,
 * including the "Annotating points of interest" section.
 */

import { useEffect, useState } from "react";
import { StyleSheet, Text, View, ActivityIndicator } from "react-native";
import MapView, { Marker } from "react-native-maps";
import * as Location from "expo-location";

// How far (in meters) we look for restaurants around the user
const SEARCH_RADIUS = 2000;

// Free OpenStreetMap API that returns places near a point (no API key needed)
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

// Calculate the distance between two GPS points in meters (Haversine formula)
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // radius of the Earth in meters
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Ask OpenStreetMap for restaurants near the user and return the closest one
async function findNearestRestaurant(latitude, longitude) {
  const query = `[out:json][timeout:15];
    node(around:${SEARCH_RADIUS},${latitude},${longitude})[amenity=restaurant][name];
    out 20;`;

  const response = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "data=" + encodeURIComponent(query),
  });
  const data = await response.json();

  if (!data.elements || data.elements.length === 0) {
    return null; // no restaurants found in the search radius
  }

  // Add the distance to every restaurant, then pick the closest one
  const withDistance = data.elements.map((place) => ({
    name: place.tags.name,
    cuisine: place.tags.cuisine,
    latitude: place.lat,
    longitude: place.lon,
    distance: getDistance(latitude, longitude, place.lat, place.lon),
  }));
  withDistance.sort((a, b) => a.distance - b.distance);
  return withDistance[0];
}

export default function App() {
  const [location, setLocation] = useState(null); // user GPS position
  const [restaurant, setRestaurant] = useState(null); // nearest restaurant
  const [errorMsg, setErrorMsg] = useState(null); // error text, if any

  useEffect(() => {
    (async () => {
      // 1. Ask the user for permission to use the GPS
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setErrorMsg("Permission to access location was denied.");
        return;
      }

      // 2. Get the current position of the phone
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const { latitude, longitude } = position.coords;
      setLocation({ latitude, longitude });

      // 3. Find one nearby restaurant to annotate on the map
      try {
        const nearest = await findNearestRestaurant(latitude, longitude);
        if (nearest) {
          setRestaurant(nearest);
        } else {
          setErrorMsg("No restaurants found nearby.");
        }
      } catch (error) {
        setErrorMsg("Could not load restaurant data.");
      }
    })();
  }, []);

  // Show a loading screen until we know where the user is
  if (!location) {
    return (
      <View style={styles.center}>
        {errorMsg ? (
          <Text style={styles.error}>{errorMsg}</Text>
        ) : (
          <>
            <ActivityIndicator size="large" />
            <Text style={styles.loadingText}>Finding your location...</Text>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        showsUserLocation={true}
        followsUserLocation={true}
        initialRegion={{
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.03,
          longitudeDelta: 0.03,
        }}
      >
        {/* Marker for the user's current position */}
        <Marker
          coordinate={location}
          title="You are here"
          description="Your current GPS location"
          pinColor="blue"
        />

        {/* Point of interest: the nearest restaurant */}
        {restaurant && (
          <Marker
            coordinate={{
              latitude: restaurant.latitude,
              longitude: restaurant.longitude,
            }}
            title={restaurant.name}
            description={`Restaurant, ${Math.round(restaurant.distance)} m away`}
            pinColor="red"
          />
        )}
      </MapView>

      {/* Info card at the bottom of the screen */}
      <View style={styles.card}>
        {restaurant ? (
          <>
            <Text style={styles.cardTitle}>Nearby restaurant</Text>
            <Text style={styles.cardName}>{restaurant.name}</Text>
            {restaurant.cuisine && (
              <Text style={styles.cardText}>Cuisine: {restaurant.cuisine}</Text>
            )}
            <Text style={styles.cardText}>
              Distance: {Math.round(restaurant.distance)} meters
            </Text>
          </>
        ) : (
          <Text style={styles.cardText}>
            {errorMsg ? errorMsg : "Searching for restaurants..."}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
  },
  error: {
    color: "red",
    fontSize: 16,
    textAlign: "center",
  },
  card: {
    position: "absolute",
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: "white",
    borderRadius: 12,
    padding: 15,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  cardTitle: {
    fontSize: 12,
    color: "gray",
    textTransform: "uppercase",
  },
  cardName: {
    fontSize: 18,
    fontWeight: "bold",
    marginVertical: 4,
  },
  cardText: {
    fontSize: 14,
  },
});
