import React, { useEffect, useRef } from 'react';
import { Animated, Modal, StyleSheet, Text, View } from 'react-native';
import { Radii, Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { AppButton } from './AppButton';

export const LoadingState: React.FC<{ message?: string }> = () => {
  const { colors } = useTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  const blockStyle = [styles.skeletonBlock, { backgroundColor: colors.surfaceElevated, opacity: pulse }];
  const cardStyle = [styles.skeletonCard, { backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <View style={[styles.skeletonContainer, { backgroundColor: colors.background }]}>
      <View style={styles.skeletonChips}>
        {[0, 1, 2, 3].map((i) => (
          <Animated.View key={i} style={[styles.skeletonChip, { backgroundColor: colors.surfaceElevated, opacity: pulse }]} />
        ))}
      </View>
      <View style={[cardStyle, { padding: Spacing.lg }]}>
        <Animated.View style={[blockStyle, { width: '45%', height: 14, marginBottom: 12 }]} />
        <Animated.View style={[blockStyle, { width: '65%', height: 30, marginBottom: 14 }]} />
        <Animated.View style={[blockStyle, { width: '80%', height: 12 }]} />
      </View>
      <View style={styles.skeletonGrid}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[cardStyle, styles.skeletonGridItem]}>
            <Animated.View style={[blockStyle, { width: '55%', height: 12, marginBottom: 10 }]} />
            <Animated.View style={[blockStyle, { width: '75%', height: 20 }]} />
          </View>
        ))}
      </View>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[cardStyle, styles.skeletonRow]}>
          <Animated.View style={[blockStyle, { width: 40, height: 40, borderRadius: 20 }]} />
          <View style={{ flex: 1, gap: 8 }}>
            <Animated.View style={[blockStyle, { width: '60%', height: 14 }]} />
            <Animated.View style={[blockStyle, { width: '40%', height: 12 }]} />
          </View>
          <Animated.View style={[blockStyle, { width: 64, height: 16 }]} />
        </View>
      ))}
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
  skeletonContainer: {
    flex: 1,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  skeletonChips: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  skeletonChip: {
    width: 82,
    height: 34,
    borderRadius: Radii.pill,
  },
  skeletonCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.md,
  },
  skeletonBlock: {
    borderRadius: Radii.sm,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  skeletonGridItem: {
    width: '48.5%',
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
});
