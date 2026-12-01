import React, { forwardRef } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { T } from '../ui';
import { HAS_GOOGLE } from '@/lib/taxi/geo';
import { colors } from '@/theme';

export type MapMarker = {
  key: string;
  coordinate: { latitude: number; longitude: number };
  kind: 'pickup' | 'drop' | 'stop' | 'driver' | 'me';
  title?: string;
  image?: string;
  rotation?: number;
};

type Props = {
  style?: StyleProp<ViewStyle>;
  center?: { latitude: number; longitude: number } | null;
  markers?: MapMarker[];
  route?: { latitude: number; longitude: number }[];
  showsUserLocation?: boolean;
  onRegionChangeComplete?: (center: { latitude: number; longitude: number }) => void;
  fitToMarkers?: boolean;
  zoomDelta?: number;
  children?: React.ReactNode;
};

/**
 * Map used across taxi screens: react-native-maps with Google tiles when the
 * app has a Maps key, OpenStreetMap tiles otherwise. Web (dev preview) shows
 * a placeholder card.
 */
const TaxiMap = forwardRef<any, Props>(function TaxiMap(props, ref) {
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
  // Loaded lazily so the web bundle never pulls the native module.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Maps = require('react-native-maps');
  const MapView = Maps.default;
  const { Marker, Polyline, UrlTile, PROVIDER_GOOGLE } = Maps;
  const delta = props.zoomDelta ?? 0.02;
  const region = props.center ? { ...props.center, latitudeDelta: delta, longitudeDelta: delta } : undefined;

  return (
    <View style={[{ overflow: 'hidden' }, props.style]}>
      <MapView
        ref={ref}
        style={StyleSheet.absoluteFill}
        provider={HAS_GOOGLE ? PROVIDER_GOOGLE : undefined}
        mapType={HAS_GOOGLE ? 'standard' : 'none'}
        initialRegion={region}
        showsUserLocation={props.showsUserLocation}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        onMapReady={() => {
          if (props.fitToMarkers && props.markers && props.markers.length > 1 && ref && typeof ref !== 'function') {
            ref.current?.fitToCoordinates(
              props.markers.map((m) => m.coordinate),
              { edgePadding: { top: 80, right: 60, bottom: 260, left: 60 }, animated: true },
            );
          }
        }}
        onRegionChangeComplete={(r: any) => props.onRegionChangeComplete?.({ latitude: r.latitude, longitude: r.longitude })}
      >
        {!HAS_GOOGLE ? <UrlTile urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maximumZ={19} flipY={false} /> : null}
        {props.route && props.route.length > 1 ? <Polyline coordinates={props.route} strokeColor={colors.primary} strokeWidth={4} /> : null}
        {(props.markers || []).map((m) =>
          m.kind === 'driver' && m.image ? (
            <Marker key={m.key} coordinate={m.coordinate} title={m.title} rotation={m.rotation || 0} anchor={{ x: 0.5, y: 0.5 }} flat image={{ uri: m.image }} />
          ) : (
            <Marker key={m.key} coordinate={m.coordinate} title={m.title} pinColor={m.kind === 'pickup' ? 'green' : m.kind === 'drop' ? 'red' : m.kind === 'stop' ? 'orange' : 'blue'} />
          ),
        )}
        {props.children}
      </MapView>
    </View>
  );
});

export default TaxiMap;

const styles = StyleSheet.create({
  web: { backgroundColor: '#E6EFEA', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 16 },
});
