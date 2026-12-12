import React, { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';
import { MapPin } from 'lucide-react-native';
import { T } from '../ui';
import { useMapsKey } from '@/lib/taxi/geo';
import { taxiMapHtml } from './taxiMapHtml';
import { colors } from '@/theme';

export type MapMarker = {
  key: string;
  coordinate: { latitude: number; longitude: number };
  kind: 'pickup' | 'drop' | 'stop' | 'driver' | 'me';
  title?: string;
  image?: string;
  rotation?: number;
};

type LatLng = { latitude: number; longitude: number };

type Props = {
  style?: StyleProp<ViewStyle>;
  center?: LatLng | null;
  markers?: MapMarker[];
  route?: LatLng[];
  showsUserLocation?: boolean;
  onRegionChangeComplete?: (center: LatLng) => void;
  fitToMarkers?: boolean;
  zoomDelta?: number;
  children?: React.ReactNode;
};

/**
 * Taxi map, drawn in a WebView: the Google Maps JavaScript map with the key from
 * the backend (admin → Map APIs) or Leaflet + OpenStreetMap when there's no
 * key. The native Google map needs an Android-registered key and crashed the
 * app without one, so it isn't used.
 */
const COLORS: Record<MapMarker['kind'], string> = { pickup: '#16A34A', drop: '#DC2626', stop: '#F59E0B', driver: '#0F172A', me: '#2563EB' };

const zoomFor = (delta = 0.02) => Math.max(3, Math.min(19, Math.round(Math.log2(360 / Math.max(delta, 0.0005)))));



const TaxiMap = forwardRef<any, Props>(function TaxiMap(props, _ref) {
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const [ready, setReady] = useState(false);
  const lastCenter = useRef<string>('');
  const mapsKey = useMapsKey();
  const source = useMemo(() => ({ html: taxiMapHtml(mapsKey), baseUrl: 'https://mydestination.in/' }), [mapsKey]);
  // A new key reloads the page; wait for its 'ready' before drawing again.
  useEffect(() => {
    setReady(false);
    lastCenter.current = '';
  }, [mapsKey]);

  const state = useMemo(() => {
    const centerKey = props.center ? `${props.center.latitude.toFixed(5)},${props.center.longitude.toFixed(5)}` : '';
    const recenter = !!centerKey && centerKey !== lastCenter.current;
    return {
      center: props.center ? [props.center.latitude, props.center.longitude] : null,
      zoom: zoomFor(props.zoomDelta),
      recenter,
      centerKey,
      fit: !!props.fitToMarkers && (props.markers?.length || 0) > 1,
      markers: (props.markers || []).map((m) => ({
        lat: m.coordinate.latitude,
        lng: m.coordinate.longitude,
        kind: m.kind,
        color: COLORS[m.kind],
        title: m.title,
        image: m.kind === 'driver' ? m.image : undefined,
      })),
      route: (props.route || []).map((p) => [p.latitude, p.longitude]),
    };
  }, [props.center, props.zoomDelta, props.fitToMarkers, props.markers, props.route]);

  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    web.current?.injectJavaScript(`window.__draw(${JSON.stringify(state)});true;`);
    lastCenter.current = state.centerKey;
  }, [ready, state]);

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.web, props.style]}>
        <MapPin size={28} color={colors.primary} />
        <T v="small" center>
          Map preview is available in the Android app
        </T>
        {props.center ? (
          <T v="tiny" center>
            {props.center.latitude.toFixed(4)}, {props.center.longitude.toFixed(4)}
          </T>
        ) : null}
        {props.children}
      </View>
    );
  }

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#E6EFEA' }, props.style]}>
      <WebView
        ref={web}
        source={source}
        originWhitelist={['*']}
        style={StyleSheet.absoluteFill}
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled={false}
        setSupportMultipleWindows={false}
        overScrollMode="never"
        onMessage={(e) => {
          try {
            const msg = JSON.parse(e.nativeEvent.data);
            if (msg.type === 'ready') setReady(true);
            else if (msg.type === 'center') props.onRegionChangeComplete?.({ latitude: msg.lat, longitude: msg.lng });
          } catch {
            // ignore
          }
        }}
        onShouldStartLoadWithRequest={(req) => !/^(intent|market|geo):/i.test(req.url)}
      />
      {props.children}
    </View>
  );
});

export default TaxiMap;

const styles = StyleSheet.create({
  web: { backgroundColor: '#E6EFEA', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 16 },
});
