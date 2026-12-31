import Geolocation from '@react-native-community/geolocation';
import { PermissionsAndroid, Platform } from 'react-native';

// Where the phone is right now, read once while someone registers, to fill in their pincode. Nothing runs in the
// background and the position is not kept. The website uses the browser's own location.

async function allowed() {
  if (Platform.OS !== 'android') return true;
  const { ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION } = PermissionsAndroid.PERMISSIONS;
  const answers = await PermissionsAndroid.requestMultiple([ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION]);
  // "Approximate" is enough: it gives a pincode nearby, which the member can correct.
  return Object.values(answers).includes(PermissionsAndroid.RESULTS.GRANTED);
}

const read = options =>
  new Promise(resolve => {
    Geolocation.getCurrentPosition(p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), () => resolve(null), options);
  });

/** { lat, lng }, or null without permission or when the phone can't tell. onStart runs once permission is given. */
export async function currentPosition(onStart) {
  if (!(await allowed())) return null;
  onStart?.();
  // Wi-Fi and mobile towers answer quickly, also indoors. Without them, ask the GPS.
  return (
    (await read({ enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 })) ??
    (await read({ enableHighAccuracy: true, timeout: 20_000, maximumAge: 60_000 }))
  );
}
