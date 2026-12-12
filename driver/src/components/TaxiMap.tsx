import React, { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';
import { useMapsKey } from '@/lib/taxi/geo';
import { taxiMapHtml } from './taxiMapHtml';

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
 * Taxi map, drawn in a WebView (an iframe on web). Provider and key follow the
 * admin panel (Admin → Map APIs): Google Maps with the admin's key, or Leaflet +
 * OpenStreetMap when the admin picks OpenStreetMap or sets no key. The native Google map needs an Android-registered key and crashed the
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

  const frame = useRef<any>(null);
  const onCenter = useRef(props.onRegionChangeComplete);
  onCenter.current = props.onRegionChangeComplete;
  const handle = (data: string) => {
    try {
      const msg = JSON.parse(data);
      if (msg.type === 'ready') setReady(true);
      else if (msg.type === 'center') onCenter.current?.({ latitude: msg.lat, longitude: msg.lng });
    } catch {
      // ignore
    }
  };

  // Web: the same page in an iframe, talking over postMessage.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const on = (e: MessageEvent) => {
      if (e.source && e.source === frame.current?.contentWindow && typeof e.data?.__taxiMap === 'string') handle(e.data.__taxiMap);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (Platform.OS === 'web') {
      frame.current?.contentWindow?.__draw?.(state);
      lastCenter.current = state.centerKey;
      return;
    }
    web.current?.injectJavaScript(`window.__draw(${JSON.stringify(state)});true;`);
    lastCenter.current = state.centerKey;
  }, [ready, state]);

  if (Platform.OS === 'web') {
    return (
      <View style={[{ overflow: 'hidden', backgroundColor: '#E6EFEA' }, props.style]}>
        {React.createElement('iframe', {
          key: source.html,
          ref: frame,
          srcDoc: source.html,
          title: 'Map',
          style: { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 },
        })}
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
        onMessage={(e) => handle(e.nativeEvent.data)}
        onShouldStartLoadWithRequest={(req) => !/^(intent|market|geo):/i.test(req.url)}
      />
      {props.children}
    </View>
  );
});

export default TaxiMap;
