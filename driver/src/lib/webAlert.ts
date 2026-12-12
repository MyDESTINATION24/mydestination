import { Alert, Platform } from 'react-native';

/**
 * react-native-web's Alert.alert does nothing, so confirm dialogs (log out,
 * cancel ride, delete…) silently swallow the action in the web dev preview.
 * Web only: show the browser's confirm() and run the chosen button. The
 * Android app keeps the native dialog.
 */
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (title, message, buttons) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    const list = buttons || [];
    if (list.length <= 1) {
      window.alert(text);
      list[0]?.onPress?.();
      return;
    }
    const cancel = list.find((b) => b.style === 'cancel');
    const action = [...list].reverse().find((b) => b.style !== 'cancel');
    if (window.confirm(text)) action?.onPress?.();
    else cancel?.onPress?.();
  };
}
