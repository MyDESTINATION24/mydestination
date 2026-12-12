import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Chip, Field, Img, T } from '@/components/ui';
import StepShell from '@/components/StepShell';
import Select from '@/components/Select';
import SeatBlueprint from '@/components/SeatBlueprint';
import { colors, radius, space } from '@/theme';
import { errorMessage, listOf, req } from '@/lib/api';
import { getReg, saveReg } from '@/lib/regSession';
import {
  BUILT_IN_KEYS,
  BUS_TYPES,
  DEFAULT_FIELDS,
  FieldConfig,
  POOLING_TYPES,
  VEHICLE_NUMBER_REGEX,
  currentYear,
  defaultBlueprint,
  matchesAccountType,
  normalizeVehicleNumber,
  seatCount,
} from '@/lib/vehicleForm';

const filled = (v: any) => (Array.isArray(v) ? v.length > 0 : Boolean(String(v ?? '').trim()));

/** Website StepVehicle: PATCH /drivers/onboarding/vehicle (owners send company details instead). */
export default function StepVehicle() {
  const s = getReg();
  const role = s.role || 'driver';
  const isOwner = role === 'owner';
  const registerFor = role === 'pooling' ? 'pooling' : role === 'bus_driver' ? 'bus' : s.registerFor || 'taxi';
  const isSeatVehicle = registerFor === 'pooling' || registerFor === 'bus';

  const [locations, setLocations] = useState<any[]>([]);
  const [vehicleTypes, setVehicleTypes] = useState<any[]>([]);
  const [fields, setFields] = useState<FieldConfig[]>(DEFAULT_FIELDS);
  const [form, setForm] = useState<Record<string, any>>({
    locationId: s.locationId || '',
    vehicleTypeId: s.vehicleTypeId || '',
    make: s.make || '',
    model: s.model || '',
    year: s.year || '',
    number: s.number || '',
    color: s.color || '',
    companyName: s.companyName || '',
    companyAddress: s.companyAddress || '',
    city: s.city || '',
    postalCode: s.postalCode || '',
    taxNumber: s.taxNumber || '',
    customFields: s.customFields || {},
  });
  const [seatType, setSeatType] = useState<string>(s.vehicleType || (registerFor === 'bus' ? 'standard_bus' : 'sedan'));
  const [blueprint, setBlueprint] = useState(() => s.blueprint || defaultBlueprint(seatType, registerFor));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    req.get('/drivers/service-locations').then((b) => setLocations(listOf(b))).catch(() => setError('Unable to load service locations'));
    req.get('/users/vehicle-types').then((b) => setVehicleTypes(listOf(b))).catch(() => {});
    req
      .get('/drivers/vehicle-field-templates', { params: { role: isOwner ? 'owner' : 'driver' } })
      .then((b) => {
        const r = b?.data?.results || b?.data?.data?.results || [];
        if (Array.isArray(r) && r.length) setFields(r);
      })
      .catch(() => {});
  }, [isOwner]);

  const active = useMemo(() => fields.filter((f) => f?.active !== false).sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0)), [fields]);
  const cfg = (key: string) => ({ ...(DEFAULT_FIELDS.find((f) => f.field_key === key) || ({} as any)), ...(active.find((f) => f.field_key === key) || {}) });
  const show = (key: string) => {
    const c = fields.find((f) => f.field_key === key);
    return !c || c.active !== false;
  };
  const required = (key: string) => {
    const c = fields.find((f) => f.field_key === key);
    return !c || c.is_required !== false;
  };
  const custom = active.filter((f) => !BUILT_IN_KEYS.has(String(f.field_key || '').trim()) && matchesAccountType(f.account_type, isOwner));

  const next = async () => {
    const req1 = isOwner
      ? ['locationId', 'companyName', 'companyAddress', 'city', 'postalCode', 'taxNumber'].filter(required)
      : ['locationId', 'vehicleTypeId', 'make', 'model', 'year', 'number', 'color'].filter((k) => required(k) && !(isSeatVehicle && k === 'vehicleTypeId'));
    const missingCustom = custom.find((f) => f.is_required !== false && !filled(form.customFields?.[f.field_key]));
    if (missingCustom) return setError(`${missingCustom.name || 'Additional field'} is required`);
    const missing = req1.find((k) => !filled(form[k]));
    if (missing) return setError(`${cfg(missing).name || 'This field'} is required`);
    const number = normalizeVehicleNumber(form.number);
    if (isOwner) {
      if (filled(form.postalCode) && !/^\d{6}$/.test(form.postalCode)) return setError('Postal code must be a 6 digit number');
    } else {
      const y = Number(form.year);
      if (filled(form.year) && (!/^\d{4}$/.test(form.year) || y < 1980 || y > currentYear())) return setError(`Vehicle year must be between 1980 and ${currentYear()}`);
      if (filled(number) && !VEHICLE_NUMBER_REGEX.test(number)) return setError('Vehicle number must be a valid Indian number, e.g. DL1RT1234 or MH12AB1234');
      if (/^\d+$/.test(String(form.model).trim())) return setError('Vehicle model cannot contain only numbers');
    }
    setLoading(true);
    setError('');
    try {
      const loc = locations.find((l) => String(l._id || l.id) === String(form.locationId));
      const locName = loc?.name || loc?.service_location_name || '';
      const capacity = isSeatVehicle ? seatCount(blueprint) : undefined;
      const serviceCategories = registerFor === 'both' ? ['taxi', 'outstation'] : [registerFor];
      const body = await req.patch('/drivers/onboarding/vehicle', {
        registrationId: s.registrationId,
        phone: s.phone,
        registerFor,
        serviceCategories,
        locationId: form.locationId,
        locationName: locName,
        serviceLocation: loc || null,
        vehicleTypeId: form.vehicleTypeId,
        make: form.make,
        model: form.model,
        year: form.year,
        number,
        color: form.color,
        companyName: form.companyName,
        companyAddress: form.companyAddress,
        city: isOwner ? form.city : locName || form.city,
        postalCode: form.postalCode,
        taxNumber: form.taxNumber,
        customFields: { ...form.customFields, blueprint, vehicleType: seatType, capacity },
      });
      saveReg({ ...form, number, registerFor, serviceCategories, blueprint, vehicleType: seatType, capacity, vehicleSession: body?.data?.session || null });
      router.push('/register/documents');
    } catch (e) {
      setError(errorMessage(e, 'Unable to save vehicle details'));
    } finally {
      setLoading(false);
    }
  };

  const text = (key: string, extra: any = {}) =>
    show(key) ? (
      <Field key={key} label={cfg(key).name} value={String(form[key] ?? '')} onChangeText={(v) => set(key, v)} placeholder={cfg(key).placeholder || ''} {...extra} />
    ) : null;

  return (
    <StepShell
      step={3}
      kicker={isOwner ? 'Business details' : 'Vehicle details'}
      title={isOwner ? 'Your fleet company' : 'Your vehicle'}
      subtitle={isOwner ? 'Tell us about the company that owns the vehicles.' : 'Add the vehicle you will drive with My Destination.'}
      error={error}
      footer={<Button title="Continue" loading={loading} onPress={next} />}
    >
      {show('locationId') ? (
        <Select
          label={cfg('locationId').name}
          value={form.locationId}
          onChange={(v) => set('locationId', v)}
          placeholder="Select your city"
          options={locations.map((l) => ({ value: String(l._id || l.id), label: l.service_location_name || l.name }))}
        />
      ) : null}

      {isOwner ? (
        <>
          {text('companyName')}
          {text('companyAddress')}
          {text('city')}
          {text('postalCode', { keyboardType: 'number-pad', maxLength: 6, onChangeText: (v: string) => set('postalCode', v.replace(/\D/g, '').slice(0, 6)) })}
          {text('taxNumber', { autoCapitalize: 'characters' })}
        </>
      ) : (
        <>
          {isSeatVehicle ? (
            <View style={{ marginBottom: space.md }}>
              <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>
                {registerFor === 'bus' ? 'Bus type' : 'Vehicle type'}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md }}>
                {(registerFor === 'bus' ? BUS_TYPES : POOLING_TYPES).map((t) => (
                  <Chip
                    key={t.id}
                    label={t.label}
                    active={seatType === t.id}
                    onPress={() => {
                      setSeatType(t.id);
                      setBlueprint(defaultBlueprint(t.id, registerFor));
                    }}
                  />
                ))}
              </View>
              <SeatBlueprint value={blueprint} onChange={setBlueprint} />
              <T v="tiny" center style={{ marginTop: 6 }}>
                {seatCount(blueprint)} passenger seats
              </T>
            </View>
          ) : show('vehicleTypeId') ? (
            <View style={{ marginBottom: space.md }}>
              <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>
                {cfg('vehicleTypeId').name}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {vehicleTypes.map((t) => {
                  const id = String(t._id || t.id);
                  const on = form.vehicleTypeId === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => set('vehicleTypeId', id)}
                      style={{
                        width: '31%',
                        alignItems: 'center',
                        padding: space.sm,
                        borderRadius: radius.md,
                        borderWidth: on ? 2 : 1,
                        borderColor: on ? colors.primary : colors.border,
                        backgroundColor: on ? colors.accentSoft : colors.card,
                      }}
                    >
                      <Img uri={t.image || t.icon || t.map_icon} style={{ width: 52, height: 40 }} fit="contain" />
                      <T v="tiny" bold center lines={1} color={colors.text}>
                        {String(t.name || t.vehicle_type_name || '').toUpperCase()}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          {text('make')}
          {text('model')}
          {text('year', { keyboardType: 'number-pad', maxLength: 4, onChangeText: (v: string) => set('year', v.replace(/\D/g, '').slice(0, 4)) })}
          {text('number', { autoCapitalize: 'characters', onChangeText: (v: string) => set('number', normalizeVehicleNumber(v)) })}
          {text('color')}
        </>
      )}

      {custom.map((f) => {
        const key = String(f.field_key);
        const type = String(f.field_type || 'text').toLowerCase();
        const value = form.customFields?.[key] ?? (type === 'multi_select' ? [] : '');
        const setC = (v: any) => set('customFields', { ...(form.customFields || {}), [key]: v });
        if (type === 'select')
          return <Select key={key} label={f.name} value={value} onChange={setC} placeholder={f.placeholder || `Select ${f.name}`} options={(f.options || []).map((o) => ({ value: o, label: o }))} />;
        if (type === 'multi_select')
          return (
            <View key={key} style={{ marginBottom: space.md }}>
              <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>
                {f.name}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {(f.options || []).map((o) => {
                  const on = Array.isArray(value) && value.includes(o);
                  return <Chip key={o} label={o} active={on} onPress={() => setC(on ? value.filter((x: string) => x !== o) : [...(value || []), o])} />;
                })}
              </View>
            </View>
          );
        return (
          <Field
            key={key}
            label={f.name}
            value={String(value)}
            placeholder={f.placeholder || ''}
            multiline={type === 'textarea'}
            keyboardType={type === 'number' ? 'number-pad' : 'default'}
            onChangeText={(v) => setC(type === 'number' ? v.replace(/\D/g, '') : v)}
          />
        );
      })}
    </StepShell>
  );
}
