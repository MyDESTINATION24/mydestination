import { Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Vendors can't use the server's upload endpoint (partners and admins only), so
 * images travel as base64 data URLs inside the profile or venue, as on the
 * website. A vendor's whole profile must fit one 16 MB database document, so
 * every photo is shrunk first.
 */
const MAX_SIDE = 1200;

const toDataUrl = async (asset: ImagePicker.ImagePickerAsset): Promise<string> => {
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    ctx.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.65, base64: true });
  if (!out.base64) throw new Error('Could not read that photo. Try another one.');
  return `data:image/jpeg;base64,${out.base64.replace(/^data:[^,]*,/, '')}`;
};

/** Ask camera or gallery. null = cancelled. The web preview only has the gallery. */
const chooseSource = (): Promise<'camera' | 'gallery' | null> =>
  new Promise((resolve) => {
    if (Platform.OS === 'web') return resolve('gallery');
    Alert.alert(
      'Add photo',
      undefined,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        { text: 'Camera', onPress: () => resolve('camera') },
        { text: 'Gallery', onPress: () => resolve('gallery') },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });

/** Pick up to `max` photos as compressed data URLs ([] when cancelled). */
export async function pickImages(max = 1): Promise<string[]> {
  const source = await chooseSource();
  if (!source) return [];
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission is needed to take a photo');
  }
  const res =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: max > 1, selectionLimit: max });
  if (res.canceled) return [];
  const out: string[] = [];
  for (const asset of (res.assets || []).slice(0, max)) out.push(await toDataUrl(asset));
  return out;
}
