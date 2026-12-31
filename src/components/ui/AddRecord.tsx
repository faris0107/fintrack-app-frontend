import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { Radii, Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { reportSaveError } from '../../utils/apiError';
import { FormField, FormValues, initialValues, validateFields } from '../../utils/forms';
import { AppButton } from './AppButton';
import { AppInput } from './AppInput';

export interface AddRecordProps {
  buttonTitle: string;
  formTitle: string;
  endpoint: string;
  fields: FormField[];
  toPayload: (values: FormValues) => object;
  /** Cross-field checks; returns errors by field key. */
  validate?: (values: FormValues) => Record<string, string>;
  method?: 'post' | 'put' | 'delete';
  /** Text above the fields. */
  description?: string;
  saveLabel?: string;
  destructive?: boolean;
  /** Smaller outlined button that shares a row with others. */
  compact?: boolean;
  onSaved?: (saved: any) => void;
  /** Shows the form straight away, without a button. */
  initiallyOpen?: boolean;
  onClosed?: () => void;
}

/** Button that opens a form and saves a new or changed record to the backend. */
export const AddRecord: React.FC<AddRecordProps> = ({
  buttonTitle,
  formTitle,
  endpoint,
  fields,
  toPayload,
  validate,
  method = 'post',
  description,
  saveLabel = 'Save',
  destructive = false,
  compact = false,
  onSaved,
  initiallyOpen = false,
  onClosed,
}) => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const [open, setOpen] = useState(initiallyOpen);
  const [values, setValues] = useState<FormValues>(() => (initiallyOpen ? initialValues(fields) : {}));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [openDate, setOpenDate] = useState<string | null>(null);

  const hide = () => {
    setOpen(false);
    onClosed?.();
  };

  const mutation = useMutation({
    mutationFn: async (payload: object) =>
      (method === 'delete'
        ? await apiClient.delete(endpoint, { data: payload })
        : await apiClient[method](endpoint, payload)
      ).data,
    // Let the request run (and be queued by the API client) even when the device is offline
    networkMode: 'always',
    onSuccess: (saved) => {
      hide();
      // Records also change totals, the calendar and history, so refresh everything
      void qc.invalidateQueries();
      onSaved?.(saved);
    },
    onError: (err) => {
      if (reportSaveError(err, 'Could not save. Please try again.')) hide();
    },
  });

  const show = () => {
    setValues(initialValues(fields));
    setErrors({});
    setOpenDate(null);
    setOpen(true);
  };

  const close = () => {
    if (!mutation.isPending) hide();
  };

  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const save = () => {
    const fieldErrors = validateFields(fields, values);
    const found = Object.keys(fieldErrors).length ? fieldErrors : (validate?.(values) ?? {});
    setErrors(found);
    if (!Object.keys(found).length) mutation.mutate(toPayload(values));
  };

  const renderField = (f: FormField) => {
    const value = values[f.key] ?? '';
    const label = f.optional ? `${f.label} (Optional)` : f.label;
    const error = errors[f.key];

    if (f.type === 'toggle') {
      return (
        <View key={f.key} style={styles.toggle}>
          <Text style={{ color: colors.textPrimary, flex: 1 }}>{f.label}</Text>
          <Switch
            accessibilityLabel={f.label}
            value={value === 'true'}
            onValueChange={(v) => set(f.key, String(v))}
          />
        </View>
      );
    }

    if (f.type === 'choice' || f.type === 'date') {
      return (
        <View key={f.key} style={styles.field}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
          {f.type === 'choice' ? (
            <View style={styles.chips}>
              {f.options.map((o) => {
                const active = o.value === value;
                return (
                  <TouchableOpacity
                    key={o.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => set(f.key, active && f.optional ? '' : o.value)}
                    style={[
                      styles.chip,
                      {
                        borderColor: colors.border,
                        backgroundColor: active ? colors.primary : colors.surfaceElevated,
                      },
                    ]}>
                    <Text style={{ color: active ? '#FFFFFF' : colors.textPrimary, fontSize: 12 }}>
                      {o.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`${f.label} ${value}`}
                onPress={() => setOpenDate(openDate === f.key ? null : f.key)}
                style={[styles.date, { borderColor: error ? colors.danger : colors.border }]}>
                <Text style={{ color: colors.textPrimary, fontSize: 15 }}>{value || 'Select date'}</Text>
              </TouchableOpacity>
              {openDate === f.key && (
                <Calendar
                  current={value || undefined}
                  markedDates={value ? { [value]: { selected: true, selectedColor: colors.primary } } : {}}
                  onDayPress={(day: { dateString: string }) => {
                    set(f.key, day.dateString);
                    setOpenDate(null);
                  }}
                  theme={{
                    calendarBackground: colors.surface,
                    dayTextColor: colors.textPrimary,
                    monthTextColor: colors.textPrimary,
                    todayTextColor: colors.primary,
                    arrowColor: colors.primary,
                    textDisabledColor: colors.textSecondary,
                  }}
                />
              )}
            </>
          )}
          {!!error && <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>}
        </View>
      );
    }

    return (
      <AppInput
        key={f.key}
        label={label}
        error={error}
        value={value}
        onChangeText={(t) => set(f.key, t)}
        placeholder={f.placeholder}
        maxLength={f.maxLength}
        multiline={f.type === 'multiline'}
        secureTextEntry={f.input === 'password'}
        autoCapitalize={f.input === 'code' ? 'characters' : f.input ? 'none' : undefined}
        autoCorrect={f.input ? false : undefined}
        keyboardType={f.type === 'amount' ? 'numeric' : f.input === 'email' ? 'email-address' : 'default'}
      />
    );
  };

  return (
    <>
      {!initiallyOpen && (
        <AppButton
          title={buttonTitle}
          variant={compact ? 'outline' : 'primary'}
          onPress={show}
          style={compact ? { flex: 1 } : { marginBottom: Spacing.md }}
        />
      )}
      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}>
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{formTitle}</Text>
            {!!description && (
              <Text style={[styles.description, { color: colors.textSecondary }]}>{description}</Text>
            )}
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>
              {fields.filter((f) => !f.visibleWhen || f.visibleWhen(values)).map(renderField)}
            </ScrollView>
            <View style={styles.actions}>
              <AppButton title="Cancel" variant="outline" onPress={close} style={{ flex: 1 }} />
              <AppButton
                title={saveLabel}
                variant={destructive ? 'danger' : 'primary'}
                loading={mutation.isPending}
                onPress={save}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  card: { maxHeight: '90%', padding: Spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  title: { fontSize: 18, fontWeight: '800', marginBottom: Spacing.md },
  description: { fontSize: 13, marginTop: -8, marginBottom: Spacing.md },
  scroll: { flexGrow: 0, flexShrink: 1 },
  field: { marginBottom: Spacing.md },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  toggle: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radii.pill, borderWidth: 1 },
  date: { borderWidth: 1, borderRadius: Radii.sm, paddingHorizontal: Spacing.md, paddingVertical: 12 },
  error: { fontSize: 12, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 12, marginTop: Spacing.md },
});
