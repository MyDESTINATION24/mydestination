import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Wallet } from 'lucide-react-native';
import { Button, T } from './ui';
import { colors, radius, rupees, space } from '@/theme';
import { walletAlert } from '@/lib/jobs';

/** Website LowBalanceModal: blocked / warning wallet state with a top-up shortcut. */
export default function LowBalanceModal({ visible, alert, onClose }: { visible: boolean; alert: ReturnType<typeof walletAlert>; onClose: () => void }) {
  const progress = alert.cashLimit > 0 ? Math.min(100, (alert.used / alert.cashLimit) * 100) : 0;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: space.xl }} onPress={onClose}>
        <Pressable style={{ backgroundColor: colors.card, borderRadius: radius.xl, padding: space.xl, gap: space.md }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: alert.blocked ? colors.dangerSoft : colors.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Wallet size={26} color={alert.blocked ? colors.danger : colors.warning} />
          </View>
          <T v="h2">{alert.blocked ? 'Top up to keep driving' : 'Wallet running low'}</T>
          <T v="small">
            {alert.belowMinimum
              ? 'Your minimum wallet balance is not maintained. Please top up to continue taking rides.'
              : alert.exceeded
                ? 'Your cash limit has been exceeded. Please deposit cash to continue taking rides.'
                : 'Your available wallet balance is getting low. Top up soon to avoid going offline.'}
          </T>
          <View style={{ backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: space.md, gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="small">{alert.belowMinimum ? 'Current balance' : 'Used'}</T>
              <T bold>{rupees(Math.abs(alert.belowMinimum ? alert.balance : alert.used), { decimals: true })}</T>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="small">{alert.belowMinimum ? 'Required' : 'Cash limit'}</T>
              <T bold>{rupees(alert.belowMinimum ? alert.minimum : alert.cashLimit)}</T>
            </View>
            {!alert.belowMinimum && alert.cashLimit > 0 ? (
              <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}>
                <View style={{ width: `${progress}%`, height: 6, backgroundColor: alert.blocked ? colors.danger : colors.warning }} />
              </View>
            ) : null}
          </View>
          <Button
            title="Top up wallet"
            onPress={() => {
              onClose();
              router.push('/(driver)/wallet');
            }}
          />
          <Button title="Later" variant="ghost" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
