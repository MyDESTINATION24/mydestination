import * as ImagePicker from 'expo-image-picker';

export type PickedImage = { dataUrl: string; fileName: string; mimeType: string };

/** Camera or gallery → data URL (what the website's document uploads send). */
export async function pickImage(fromCamera: boolean, opts: { square?: boolean; quality?: number } = {}): Promise<PickedImage | null> {
  const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error(fromCamera ? 'Camera permission is needed to take a photo' : 'Photo access is needed to pick an image');
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: opts.quality ?? 0.6,
    base64: true,
    ...(opts.square ? { allowsEditing: true, aspect: [1, 1] as [number, number] } : {}),
  };
  const res = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  const asset = res.canceled ? null : res.assets?.[0];
  if (!asset?.base64) return null;
  const mimeType = String(asset.mimeType || 'image/jpeg').toLowerCase();
  const ext = mimeType.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
  return {
    dataUrl: `data:${mimeType};base64,${asset.base64}`,
    fileName: asset.fileName || `capture-${Date.now()}.${ext}`,
    mimeType,
  };
}
