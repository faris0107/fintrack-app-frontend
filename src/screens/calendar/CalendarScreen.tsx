import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppCard } from '../../components/ui/AppCard';
import { LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';

export const CalendarScreen: React.FC = () => {
  const { colors } = useTheme();
  const { currencyCode, currencySymbol } = useSettingsStore();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  const { data: events, isLoading } = useQuery({
    queryKey: ['calendar-events'],
    queryFn: async () => (await apiClient.get('/calendar/events')).data,
  });

  const markedDates = useMemo(() => {
    const marks: Record<string, any> = {};
    for (const ev of events ?? []) {
      const dateKey = String(ev.eventDate).slice(0, 10);
      marks[dateKey] = { marked: true, dotColor: ev.colorHex || colors.primary };
    }
    marks[selectedDate] = { ...(marks[selectedDate] ?? {}), selected: true, selectedColor: colors.primary };
    return marks;
  }, [events, selectedDate, colors.primary]);

  const dayEvents = (events ?? []).filter((e: any) => String(e.eventDate).slice(0, 10) === selectedDate);

  if (isLoading) return <LoadingState message="Loading financial calendar..." />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }}>
      <Calendar
        markedDates={markedDates}
        onDayPress={(day: { dateString: string }) => setSelectedDate(day.dateString)}
        theme={{
          calendarBackground: colors.surface,
          dayTextColor: colors.textPrimary,
          monthTextColor: colors.textPrimary,
          todayTextColor: colors.primary,
        }}
      />
      <View style={{ padding: Spacing.md }}>
        <Text style={{ color: colors.textPrimary, fontWeight: '700', marginBottom: 8 }}>
          Events on {selectedDate}
        </Text>
        {dayEvents.length === 0 ? (
          <Text style={{ color: colors.textSecondary }}>No financial events on this date.</Text>
        ) : (
          dayEvents.map((ev: any) => (
            <AppCard key={ev.id}>
              <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{ev.title}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                {ev.eventType} {ev.amount ? `• ${formatCurrency(ev.amount, currencyCode, currencySymbol)}` : ''}
              </Text>
            </AppCard>
          ))
        )}
      </View>
    </ScrollView>
  );
};
