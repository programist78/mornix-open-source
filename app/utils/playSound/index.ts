import {
  type AVPlaybackSource,
  Audio,
  InterruptionModeAndroid,
  InterruptionModeIOS,
} from "expo-av";

let currentSound: Audio.Sound | null = null;

export const playSound = async (
  source: AVPlaybackSource,
  onFinished?: () => void,
) => {
  try {
    if (currentSound) {
      await currentSound.stopAsync();
      await currentSound.unloadAsync();
      currentSound = null;
    }

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      interruptionModeIOS: InterruptionModeIOS.DoNotMix,
      playsInSilentModeIOS: true,
      interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    const { sound } = await Audio.Sound.createAsync(source);
    currentSound = sound;

    await sound.playAsync();

    sound.setOnPlaybackStatusUpdate((status) => {
      if (!status.isLoaded || !status.didJustFinish) return;

      sound.unloadAsync().catch((error) => {
        console.warn("Failed to unload finished sound", error);
      });
      currentSound = null;
      onFinished?.();
    });
  } catch (error) {
    console.error("Failed to load sound:", error);
    console.error("Sound source:", source);
    onFinished?.();
  }
};

export const stopCurrentSound = async () => {
  if (!currentSound) return;

  try {
    await currentSound.stopAsync();
    await currentSound.unloadAsync();
  } catch (error) {
    console.log("Error stopping sound:", error);
  } finally {
    currentSound = null;
  }
};

export const playSequentialSounds = async (
  sources: AVPlaybackSource[],
  onAllFinished?: () => void,
) => {
  try {
    await stopCurrentSound();

    let currentIndex = 0;

    const playNext = async () => {
      if (currentIndex >= sources.length) {
        onAllFinished?.();
        return;
      }

      const source = sources[currentIndex];
      currentIndex += 1;

      await playSound(source, () => {
        playNext().catch((error) => {
          console.error("Failed to play next sound:", error);
          onAllFinished?.();
        });
      });
    };

    await playNext();
  } catch (error) {
    console.error("Failed to play sequential sounds:", error);
    onAllFinished?.();
  }
};

export default playSound;
