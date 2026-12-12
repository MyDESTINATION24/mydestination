import React, { useState } from 'react';
import { Button, Field, T } from './ui';
import { colors, space } from '@/theme';
import { BankDetails, emptyBank, validateBank } from '@/lib/bank';

export default function BankForm({ initial, onSave, saving, action = 'Save bank details' }: { initial?: Partial<BankDetails>; onSave: (b: BankDetails) => void; saving?: boolean; action?: string }) {
  const [b, setB] = useState<BankDetails>({ ...emptyBank(), ...Object.fromEntries(Object.entries(initial || {}).filter(([, v]) => typeof v === 'string')) } as BankDetails);
  const [error, setError] = useState('');
  const set = (k: keyof BankDetails, v: string) => setB((p) => ({ ...p, [k]: v }));
  return (
    <>
      <Field label="Account holder name" value={b.accountHolderName} onChangeText={(v) => set('accountHolderName', v.replace(/[^a-zA-Z\s.]/g, ''))} placeholder="As per bank records" />
      <Field label="Account number" value={b.accountNumber} onChangeText={(v) => set('accountNumber', v.replace(/\D/g, '').slice(0, 18))} keyboardType="number-pad" placeholder="9-18 digits" />
      <Field label="IFSC code" value={b.ifscCode} onChangeText={(v) => set('ifscCode', v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))} autoCapitalize="characters" placeholder="e.g. SBIN0001234" />
      <Field label="Bank name" value={b.bankName} onChangeText={(v) => set('bankName', v)} placeholder="e.g. State Bank of India" />
      {error ? <T v="small" bold color={colors.danger} style={{ marginBottom: space.md }}>{error}</T> : null}
      <Button
        title={action}
        loading={saving}
        onPress={() => {
          const msg = validateBank(b);
          setError(msg);
          if (!msg) onSave({ ...b, accountHolderName: b.accountHolderName.trim(), bankName: b.bankName.trim() });
        }}
      />
    </>
  );
}
