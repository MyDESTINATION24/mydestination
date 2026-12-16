import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Calendar, User } from 'lucide-react-native';
import { Card, Row, T } from './ui';
import LeadStatus from './LeadStatus';
import { colors, shortDate, space } from '@/theme';
import { Lead } from '@/lib/leads';

/** Website LeadsInbox list card. */
export default function LeadRow({ lead }: { lead: Lead }) {
  return (
    <Card style={styles.row} onPress={() => router.push(`/lead/${lead._id}`)}>
      <View style={styles.avatar}>
        <User size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <T bold lines={1}>{lead.name}</T>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={4} style={{ flexShrink: 1 }}>
            <Calendar size={12} color={colors.textMuted} />
            <T v="tiny" bold lines={1}>Event date: {lead.weddingDate ? shortDate(lead.weddingDate) : 'TBD'}</T>
          </Row>
          <LeadStatus status={lead.status} />
        </Row>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: 14, marginBottom: 10 },
  avatar: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bgDeep, alignItems: 'center', justifyContent: 'center' },
});
