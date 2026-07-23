import React, { useState, useEffect } from 'react';
import {
  View, TouchableOpacity, ScrollView, StyleSheet,
  Alert, TextInput, ActivityIndicator,
} from 'react-native';
import { Text } from '../../components/GlobalComponents';
import { shopApi, timeSlotApi, TimeSlot } from '../../services/api';
import OffersManagement from './OffersManagement';

interface TimeslotManagementProps {
  shopName: string;
}

interface SlotConfig {
  slot_duration_minutes: number;
  slot_capacity: number;
  is_active: boolean;
  is_holiday_mode: boolean;
  is_timeslot_ordering_enabled: boolean;
  opens_at?: string;
  closes_at?: string;
}

const DURATION_OPTIONS = ['5', '10', '15', '20', '30', '45', '60'];

export default function TimeslotManagement({ shopName }: TimeslotManagementProps) {
  const [activeTab, setActiveTab] = useState<'timeslots' | 'offers'>('timeslots');

  // Backend config state
  const [config, setConfig] = useState<SlotConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [shopId, setShopId] = useState<number | null>(null);
  const [upcomingSlots, setUpcomingSlots] = useState<TimeSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [togglingSlotId, setTogglingSlotId] = useState<number | null>(null);
  const [togglingOrdering, setTogglingOrdering] = useState(false);

  // Edit form state (mirrors config while editing)
  const [isEditing, setIsEditing] = useState(false);
  const [draftDuration, setDraftDuration] = useState('10');
  const [draftCapacity, setDraftCapacity] = useState('10');
  const [draftEnabled, setDraftEnabled] = useState(true);
  const [draftHolidayMode, setDraftHolidayMode] = useState(false);
  const [draftTimeslotOrderingEnabled, setDraftTimeslotOrderingEnabled] = useState(false);

  // ─── Load shop config from backend ────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    shopApi.getMyShop().then(response => {
      if (cancelled) return;
      if (response.data) {
        const d = response.data;
        setShopId(d.id);
        const cfg: SlotConfig = {
          slot_duration_minutes: d.slot_duration_minutes ?? 10,
          slot_capacity: d.slot_capacity ?? 10,
          is_active: d.is_active !== false,
          is_holiday_mode: d.is_holiday_mode ?? false,
          is_timeslot_ordering_enabled: d.is_timeslot_ordering_enabled ?? false,
          opens_at: d.opens_at,
          closes_at: d.closes_at,
        };
        setConfig(cfg);
        // Seed draft fields from loaded data
        setDraftDuration(String(cfg.slot_duration_minutes));
        setDraftCapacity(String(cfg.slot_capacity));
        setDraftEnabled(cfg.is_active);
        setDraftHolidayMode(cfg.is_holiday_mode);
        setDraftTimeslotOrderingEnabled(cfg.is_timeslot_ordering_enabled);
      }
      setLoading(false);
    }).catch(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const loadUpcomingSlots = async (ownerShopId: number) => {
    setSlotsLoading(true);
    try {
      const response = await timeSlotApi.getSlots(ownerShopId, undefined, 12);
      if (response.data) {
        setUpcomingSlots(response.data);
      } else {
        setUpcomingSlots([]);
      }
    } catch {
      setUpcomingSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  useEffect(() => {
    if (shopId) {
      loadUpcomingSlots(shopId);
    }
  }, [shopId]);

  // ─── Helpers ──────────────────────────────────────────────────────────────

  const currentOrders = 5; // TODO: replace with real live order count from backend
  const capacity = (config?.slot_capacity ?? parseInt(draftCapacity)) || 10;
  const fillPct = Math.min(100, Math.round((currentOrders / capacity) * 100));
  const remaining = Math.max(0, capacity - currentOrders);

  const getStatus = () => {
    if (!config?.is_active || config?.is_holiday_mode) return { text: 'PAUSED',   color: '#999' };
    if (remaining === 0)   return { text: 'FULL',     color: '#dc3545' };
    if (remaining <= 2)    return { text: 'FILLING',  color: '#ff9800' };
    return                        { text: 'ACTIVE',   color: '#4CAF50' };
  };

  const handleEdit = () => {
    if (!config) return;
    setDraftDuration(String(config.slot_duration_minutes));
    setDraftCapacity(String(config.slot_capacity));
    setDraftEnabled(config.is_active);
    setDraftHolidayMode(config.is_holiday_mode);
    setDraftTimeslotOrderingEnabled(config.is_timeslot_ordering_enabled);
    setIsEditing(true);
  };

  const handleCancelEdit = () => setIsEditing(false);

  const handleSave = async () => {
    const capacityNum = parseInt(draftCapacity);
    if (isNaN(capacityNum) || capacityNum < 1 || capacityNum > 50) {
      Alert.alert('Error', 'Max orders must be between 1 and 50');
      return;
    }

    setSaving(true);
    try {
      const updates = {
        slot_duration_minutes: parseInt(draftDuration),
        slot_capacity: capacityNum,
        is_active: draftEnabled,
        is_holiday_mode: draftHolidayMode,
        is_timeslot_ordering_enabled: draftTimeslotOrderingEnabled,
      };
      const response = await shopApi.updateMyShop(updates);
      if (response.data) {
        setConfig(prev => prev ? { ...prev, ...updates } : null);
        setIsEditing(false);
        if (shopId) {
          loadUpcomingSlots(shopId);
        }
        Alert.alert('Success', 'Timeslot settings updated');
      } else {
        Alert.alert('Error', response.error ?? 'Failed to update settings');
      }
    } catch {
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ─── Sub-renders ──────────────────────────────────────────────────────────

  const status = getStatus();

  const renderStatusCard = () => (
    <View style={styles.statusCard}>
      {/* Header row */}
      <View style={styles.statusHeader}>
        <View style={styles.statusLeft}>
          <View style={[styles.statusDot, { backgroundColor: status.color }]} />
          <View>
            <Text style={styles.statusTitle}>Timeslot Status</Text>
            <Text style={styles.statusSubtitle}>
              {config?.is_holiday_mode
                ? 'Holiday mode – slots paused'
                : config?.is_active
                  ? 'Currently accepting orders'
                  : 'Shop is closed'}
            </Text>
          </View>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
          <Text style={styles.statusBadgeText}>{status.text}</Text>
        </View>
      </View>

      {/* Quick stats */}
      <View style={styles.quickStats}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>
            {config?.slot_duration_minutes ?? draftDuration}
          </Text>
          <Text style={styles.statLabel}>Minutes</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{capacity}</Text>
          <Text style={styles.statLabel}>Capacity</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{remaining}</Text>
          <Text style={styles.statLabel}>Available</Text>
        </View>
      </View>

      {/* Progress ring (CSS-style visual) */}
      <View style={styles.progressOuter}>
        <View style={styles.progressRing}>
          <Text style={styles.progressPct}>{fillPct}%</Text>
          <Text style={styles.progressLbl}>Filled</Text>
        </View>
        <View style={styles.progressBarTrack}>
          <View style={[styles.progressBarFill, {
            width: `${fillPct}%` as any,
            backgroundColor: status.color,
          }]} />
        </View>
        <Text style={styles.progressBarCaption}>
          {currentOrders} of {capacity} orders this slot
        </Text>
      </View>
    </View>
  );

  const renderConfigCard = () => (
    <View style={styles.configCard}>
      <View style={styles.configHeader}>
        <Text style={styles.configTitle}>Configuration</Text>
        {!isEditing && (
          <TouchableOpacity style={styles.editIconBtn} onPress={handleEdit}>
            <Text style={styles.editIconText}>✏️</Text>
          </TouchableOpacity>
        )}
      </View>

      {isEditing ? (
        <View style={styles.editForm}>

          {/* Duration chips */}
          <View style={styles.configSection}>
            <Text style={styles.configLabel}>⏱️ Slot Duration</Text>
            <View style={styles.durationGrid}>
              {DURATION_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt}
                  style={[styles.durationChip, draftDuration === opt && styles.durationChipActive]}
                  onPress={() => setDraftDuration(opt)}
                >
                  <Text style={[
                    styles.durationChipText,
                    draftDuration === opt && styles.durationChipTextActive,
                  ]}>
                    {opt}m
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Capacity input */}
          <View style={styles.configSection}>
            <Text style={styles.configLabel}>📊 Max Orders per Slot</Text>
            <View style={styles.capacityRow}>
              <TextInput
                style={styles.capacityInput}
                value={draftCapacity}
                onChangeText={setDraftCapacity}
                placeholder="e.g. 10"
                placeholderTextColor="#999"
                keyboardType="numeric"
                maxLength={2}
              />
              <Text style={styles.capacitySuffix}>orders</Text>
            </View>
          </View>

          {/* Shop open/close toggle */}
          <View style={styles.configSection}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleInfo}>
                <Text style={styles.toggleTitle}>Time-slot ordering</Text>
                <Text style={styles.toggleSubtitle}>
                  {draftTimeslotOrderingEnabled
                    ? 'Customers must choose a slot before ordering'
                    : 'Customers can order without selecting a slot'}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.toggle, draftTimeslotOrderingEnabled && styles.toggleActive]}
                onPress={() => setDraftTimeslotOrderingEnabled(!draftTimeslotOrderingEnabled)}
              >
                <View style={[styles.toggleKnob, draftTimeslotOrderingEnabled && styles.toggleKnobActive]} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.configSection}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleInfo}>
                <Text style={styles.toggleTitle}>Shop Open</Text>
                <Text style={styles.toggleSubtitle}>
                  {draftEnabled ? 'Customers can place orders' : 'Shop is closed'}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.toggle, draftEnabled && styles.toggleActive]}
                onPress={() => setDraftEnabled(!draftEnabled)}
              >
                <View style={[styles.toggleKnob, draftEnabled && styles.toggleKnobActive]} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Holiday mode toggle */}
          <View style={styles.configSection}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleInfo}>
                <Text style={styles.toggleTitle}>🏖️ Holiday Mode</Text>
                <Text style={styles.toggleSubtitle}>
                  {draftHolidayMode ? 'All slots paused for today' : 'Operating normally'}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.toggle, draftHolidayMode && styles.toggleHoliday]}
                onPress={() => setDraftHolidayMode(!draftHolidayMode)}
              >
                <View style={[styles.toggleKnob, draftHolidayMode && styles.toggleKnobActive]} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Action buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelEdit}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
              {saving
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={styles.saveBtnText}>Save Changes</Text>
              }
            </TouchableOpacity>
          </View>

        </View>
      ) : (
        <View style={styles.configDisplay}>
          {[
            { label: 'Duration',     value: `${config?.slot_duration_minutes ?? '–'} minutes` },
            { label: 'Max Orders',   value: `${config?.slot_capacity ?? '–'} orders` },
            { label: 'Opens At',     value: config?.opens_at ?? '–' },
            { label: 'Closes At',    value: config?.closes_at ?? '–' },
          ].map(row => (
            <View key={row.label} style={styles.configRow}>
              <Text style={styles.configRowLabel}>{row.label}</Text>
              <Text style={styles.configRowValue}>{row.value}</Text>
            </View>
          ))}

          {/* Status chips */}
          <View style={styles.configRow}>
            <Text style={styles.configRowLabel}>Time-slot ordering</Text>
            <View style={[styles.chip, {
              backgroundColor: config?.is_timeslot_ordering_enabled ? '#4CAF50' : '#607d8b',
            }]}>
              <Text style={styles.chipText}>
                {config?.is_timeslot_ordering_enabled ? 'Required' : 'Optional'}
              </Text>
            </View>
          </View>
          <View style={styles.configRow}>
            <Text style={styles.configRowLabel}>Shop Status</Text>
            <View style={[styles.chip, {
              backgroundColor: config?.is_active ? '#4CAF50' : '#dc3545',
            }]}>
              <Text style={styles.chipText}>
                {config?.is_active ? 'Open' : 'Closed'}
              </Text>
            </View>
          </View>
          <View style={styles.configRow}>
            <Text style={styles.configRowLabel}>Holiday Mode</Text>
            <View style={[styles.chip, {
              backgroundColor: config?.is_holiday_mode ? '#ff9800' : '#607d8b',
            }]}>
              <Text style={styles.chipText}>
                {config?.is_holiday_mode ? 'Active' : 'Off'}
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );

  const renderOrderingToggleCard = () => (
    <View style={styles.configCard}>
      <View style={styles.quickToggleHeader}>
        <View style={styles.toggleInfo}>
          <Text style={styles.configTitle}>Enable Time Slots</Text>
          <Text style={styles.toggleSubtitle}>
            {config?.is_timeslot_ordering_enabled
              ? 'Customers must select a time slot before placing an order.'
              : 'Customers can place orders without choosing a time slot.'}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.toggle, config?.is_timeslot_ordering_enabled && styles.toggleActive]}
          disabled={togglingOrdering}
          onPress={async () => {
            if (!config) return;
            setTogglingOrdering(true);
            const nextValue = !config.is_timeslot_ordering_enabled;
            const response = await shopApi.updateMyShop({
              is_timeslot_ordering_enabled: nextValue,
            });
            if (response.data) {
              setConfig(prev => prev ? { ...prev, is_timeslot_ordering_enabled: nextValue } : prev);
              setDraftTimeslotOrderingEnabled(nextValue);
            } else {
              Alert.alert('Error', response.error ?? 'Failed to update time-slot ordering');
            }
            setTogglingOrdering(false);
          }}
        >
          <View style={[styles.toggleKnob, config?.is_timeslot_ordering_enabled && styles.toggleKnobActive]} />
        </TouchableOpacity>
      </View>
      <Text style={styles.quickToggleFootnote}>
        This is the main switch. Turn it on to make slot selection compulsory on the customer side.
      </Text>
    </View>
  );

  const renderSlotManagementCard = () => (
    <View style={styles.configCard}>
      <View style={styles.configHeader}>
        <Text style={styles.configTitle}>Upcoming Slots</Text>
      </View>
      <Text style={styles.slotHelperText}>
        Activate or pause individual pickup slots. Inactive slots will not be shown to customers.
      </Text>

      {slotsLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#FF6B35" />
          <Text style={styles.loadingText}>Loading upcoming slots...</Text>
        </View>
      ) : upcomingSlots.length > 0 ? (
        <View style={styles.slotList}>
          {upcomingSlots.map(slot => {
            const dateText = new Date(`${slot.date}T00:00:00`).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            });
            const isToggling = togglingSlotId === slot.id;

            return (
              <View key={slot.id} style={styles.slotCard}>
                <View style={styles.slotInfo}>
                  <Text style={styles.slotTitle}>
                    {dateText} • {slot.start_time.slice(0, 5)} - {slot.end_time.slice(0, 5)}
                  </Text>
                  <Text style={styles.slotMeta}>
                    Capacity {slot.capacity} • Booked {slot.booked_count} • Left {slot.spots_left}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.slotToggleBtn, slot.is_active ? styles.slotToggleActive : styles.slotTogglePaused]}
                  disabled={isToggling}
                  onPress={async () => {
                    setTogglingSlotId(slot.id);
                    const response = await timeSlotApi.toggleStatus(slot.id, !slot.is_active);
                    if (response.data) {
                      setUpcomingSlots(prev => prev.map(item => (item.id === slot.id ? response.data! : item)));
                    } else {
                      Alert.alert('Error', response.error ?? 'Failed to update slot status');
                    }
                    setTogglingSlotId(null);
                  }}
                >
                  <Text style={styles.slotToggleText}>
                    {isToggling ? 'Saving...' : slot.is_active ? 'Active' : 'Paused'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={styles.emptySlotText}>
          No upcoming slots generated yet. Set opening hours, duration, and capacity to start creating slots.
        </Text>
      )}
    </View>
  );

  // ─── Main render ──────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      {/* Tab bar */}
      <View style={styles.tabBar}>
        {(['timeslots', 'offers'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'timeslots' ? '⏰ Timeslots' : '🎉 Offers'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'timeslots' ? (
        <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
          {/* Page header */}
          <View style={styles.pageHeader}>
            <Text style={styles.pageTitle}>⏰ Timeslot Management</Text>
            <Text style={styles.pageSubtitle}>Configure your ordering slot settings</Text>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#FF6B35" />
              <Text style={styles.loadingText}>Loading settings…</Text>
            </View>
          ) : (
            <View style={styles.cards}>
              {renderStatusCard()}
              {renderOrderingToggleCard()}
              {renderConfigCard()}
              {renderSlotManagementCard()}
            </View>
          )}
        </ScrollView>
      ) : (
        <OffersManagement shopName={shopName} />
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },

  // Tabs
  tabBar: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#e0e0e0',
  },
  tab: {
    flex: 1, paddingVertical: 16, alignItems: 'center',
    borderBottomWidth: 3, borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: '#FF6B35', backgroundColor: '#fff8f8' },
  tabText: { fontSize: 14, fontWeight: '600', color: '#666' },
  tabTextActive: { color: '#FF6B35', fontWeight: '700' },

  // Content
  content: { flex: 1 },
  contentInner: { padding: 16, paddingBottom: 120 },

  // Page header
  pageHeader: { marginBottom: 24 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#1a1a1a' },
  pageSubtitle: { fontSize: 14, color: '#666', fontWeight: '500', marginTop: 4 },

  // Loading
  loadingBox: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  loadingText: { fontSize: 15, color: '#666' },

  cards: { gap: 20 },

  // Status card
  statusCard: {
    backgroundColor: '#c09a7e',
    borderRadius: 20, padding: 20,
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  statusHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 16,
  },
  statusLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statusTitle: { fontSize: 14, fontWeight: '700', color: '#fff' },
  statusSubtitle: { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusBadgeText: { fontSize: 11, fontWeight: '700', color: '#fff' },

  // Quick stats
  quickStats: {
    flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 14, padding: 14, marginBottom: 16,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800', color: '#fff' },
  statLabel: { fontSize: 10, color: 'rgba(255,255,255,0.8)', fontWeight: '600', marginTop: 2 },
  statDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.25)', marginHorizontal: 8 },

  // Progress
  progressOuter: { alignItems: 'center', gap: 8 },
  progressRing: { alignItems: 'center' },
  progressPct: { fontSize: 22, fontWeight: '900', color: '#fff' },
  progressLbl: { fontSize: 10, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  progressBarTrack: {
    width: '100%', height: 8, backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 4, overflow: 'hidden',
  },
  progressBarFill: { height: '100%', borderRadius: 4 },
  progressBarCaption: { fontSize: 11, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },

  // Config card
  configCard: {
    backgroundColor: '#fff', borderRadius: 20, padding: 24,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  configHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 20,
  },
  quickToggleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  configTitle: { fontSize: 20, fontWeight: '700', color: '#1a1a1a' },
  editIconBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#f8f9fa', justifyContent: 'center', alignItems: 'center',
  },
  editIconText: { fontSize: 16 },

  // Edit form
  editForm: { gap: 24 },
  configSection: { gap: 10 },
  configLabel: { fontSize: 15, fontWeight: '600', color: '#1a1a1a' },

  durationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  durationChip: {
    backgroundColor: '#f8f9fa', borderWidth: 2, borderColor: '#e9ecef',
    borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10,
  },
  durationChipActive: { backgroundColor: '#FF6B35', borderColor: '#FF6B35' },
  durationChipText: { fontSize: 14, fontWeight: '600', color: '#666' },
  durationChipTextActive: { color: '#fff' },

  capacityRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#f8f9fa', borderRadius: 14,
    borderWidth: 2, borderColor: '#e9ecef', paddingHorizontal: 16,
  },
  capacityInput: {
    flex: 1, paddingVertical: 14, fontSize: 16,
    fontWeight: '600', color: '#1a1a1a',
  },
  capacitySuffix: { fontSize: 14, color: '#999', fontWeight: '500' },

  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  toggleInfo: { flex: 1, marginRight: 16 },
  toggleTitle: { fontSize: 15, fontWeight: '600', color: '#1a1a1a', marginBottom: 2 },
  toggleSubtitle: { fontSize: 13, color: '#666' },
  toggle: {
    width: 52, height: 30, backgroundColor: '#e9ecef',
    borderRadius: 15, justifyContent: 'center', paddingHorizontal: 3,
  },
  toggleActive: { backgroundColor: '#4CAF50' },
  toggleHoliday: { backgroundColor: '#ff9800' },
  toggleKnob: {
    width: 24, height: 24, backgroundColor: '#fff', borderRadius: 12,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  toggleKnobActive: { alignSelf: 'flex-end' },

  actionRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: {
    flex: 1, paddingVertical: 15, borderRadius: 14,
    backgroundColor: '#f8f9fa', borderWidth: 2, borderColor: '#e9ecef', alignItems: 'center',
  },
  cancelBtnText: { fontSize: 15, fontWeight: '600', color: '#666' },
  saveBtn: {
    flex: 1, paddingVertical: 15, borderRadius: 14,
    backgroundColor: '#4CAF50', alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },

  // Config display (read mode)
  configDisplay: { gap: 4 },
  configRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  configRowLabel: { fontSize: 15, color: '#666', fontWeight: '500' },
  configRowValue: { fontSize: 15, color: '#1a1a1a', fontWeight: '600' },
  chip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10 },
  chipText: { fontSize: 12, fontWeight: '600', color: '#fff' },
  quickToggleFootnote: {
    fontSize: 12,
    color: '#666',
    lineHeight: 18,
    marginTop: 12,
  },
  slotHelperText: {
    fontSize: 13,
    color: '#666',
    marginBottom: 14,
    lineHeight: 18,
  },
  slotList: { gap: 12 },
  slotCard: {
    borderWidth: 1,
    borderColor: '#ececec',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  slotInfo: { flex: 1 },
  slotTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  slotMeta: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  slotToggleBtn: {
    minWidth: 84,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: 'center',
  },
  slotToggleActive: {
    backgroundColor: '#4CAF50',
  },
  slotTogglePaused: {
    backgroundColor: '#9e9e9e',
  },
  slotToggleText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  emptySlotText: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
});
