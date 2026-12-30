import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';
import { Radii, Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

interface AppCardProps extends ViewProps {
  padded?: boolean;
}

export const AppCard: React.FC<AppCardProps> = ({
  children,
  style,
  padded = true,
  ...rest
}) => {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          padding: padded ? Spacing.md : 0,
        },
        style,
      ]}
      {...rest}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.md,
    borderWidth: 1,
    marginBottom: Spacing.sm,
  },
});
