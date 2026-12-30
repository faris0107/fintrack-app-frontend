import React from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import { Radii, Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { AppButton } from './AppButton';

export const LoadingState: React.FC<{ message?: string }> = ({ message = 'Loading...' }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.subText, { color: colors.textSecondary }]}>{message}</Text>
    </View>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.centered}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      {!!description && (
        <Text style={[styles.subText, { color: colors.textSecondary }]}>{description}</Text>
      )}
      {actionLabel && onAction && (
        <View style={styles.actionWrap}>
          <AppButton title={actionLabel} onPress={onAction} />
        </View>
      )}
    </View>
  );
};

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => {
  const { colors } = useTheme();
  return (
    <View style={styles.centered}>
      <Text style={[styles.title, { color: colors.danger }]}>Something went wrong</Text>
      <Text style={[styles.subText, { color: colors.textSecondary }]}>{message}</Text>
      {onRetry && (
        <View style={styles.actionWrap}>
          <AppButton title="Retry" variant="outline" onPress={onRetry} />
        </View>
      )}
    </View>
  );
};

export const ConfirmDialog: React.FC<{
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
          <Text style={[styles.subText, { color: colors.textSecondary, marginTop: 8 }]}>
            {message}
          </Text>
          <View style={styles.dialogActions}>
            <AppButton title="Cancel" variant="outline" onPress={onCancel} style={styles.flexBtn} />
            <AppButton
              title={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              style={styles.flexBtn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  subText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
  },
  actionWrap: {
    marginTop: Spacing.md,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  dialog: {
    width: '100%',
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: Spacing.lg,
  },
  flexBtn: {
    flex: 1,
  },
});
