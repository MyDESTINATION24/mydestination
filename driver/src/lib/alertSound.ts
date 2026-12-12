import { Platform, Vibration } from 'react-native';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

/** Looping ride-request chime + vibration (website rideRequestAlertSound). */
let player: AudioPlayer | null = null;

export function playRideAlert() {
  try {
    if (!player) {
      setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true }).catch(() => {});
      player = createAudioPlayer(require('../../assets/sounds/ride-request.wav'));
      player.loop = true;
      player.volume = 1;
    }
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // audio unavailable
  }
  if (Platform.OS !== 'web') Vibration.vibrate([0, 600, 400, 600, 400, 600], true);
}

export function stopRideAlert() {
  try {
    player?.pause();
  } catch {
    // ignore
  }
  if (Platform.OS !== 'web') Vibration.cancel();
}
