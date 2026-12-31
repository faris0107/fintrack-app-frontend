import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { purgeQueueOf } from '../../api/offlineQueue';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { useAuthStore } from '../../store/authStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';
import { validateNewPassword } from '../../utils/forms';

export const AccountCard: React.FC = () => {
  const { colors } = useTheme();
  const logoutLocal = useAuthStore((s) => s.logoutLocal);
  const [enteringCode, setEnteringCode] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => (await apiClient.get('/users/me')).data,
  });

  const sendCode = useMutation({
    mutationFn: async () => (await apiClient.post('/auth/email-verification/send')).data,
    onSuccess: () => setEnteringCode(true),
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not send the email.')),
  });

  return (
    <AppCard>
      <Text style={[styles.section, { color: colors.textPrimary }]}>Account</Text>
      {profile && (
        <Text style={{ color: colors.textSecondary, marginBottom: Spacing.sm }}>
          {profile.email}
          {profile.emailVerifiedAt ? ' • Confirmed' : profile.canVerifyEmail ? ' • Not confirmed' : ''}
        </Text>
      )}
      {profile && !profile.emailVerifiedAt && profile.canVerifyEmail && (
        <AppButton
          title="Confirm Email"
          loading={sendCode.isPending}
          onPress={() => sendCode.mutate()}
          style={{ marginBottom: Spacing.sm }}
        />
      )}
      {enteringCode && (
        <AddRecord
          initiallyOpen
          buttonTitle=""
          formTitle="Confirm Email"
          endpoint="/auth/email-verification/confirm"
          fields={[{ key: 'code', label: 'Code From the Email', type: 'text', input: 'code', maxLength: 32 }]}
          toPayload={(v) => ({ code: v.code.trim() })}
          onClosed={() => setEnteringCode(false)}
          onSaved={() => Alert.alert('Email Confirmed', 'Thank you. Your email address is confirmed.')}
        />
      )}
      <View style={styles.row}>
        <AddRecord
          compact
          buttonTitle="Change Password"
          formTitle="Change Password"
          endpoint="/auth/change-password"
          fields={[
            { key: 'current', label: 'Current Password', type: 'text', input: 'password', maxLength: 128 },
            { key: 'next', label: 'New Password', type: 'text', input: 'password', maxLength: 128 },
            { key: 'repeat', label: 'Repeat New Password', type: 'text', input: 'password', maxLength: 128 },
          ]}
          validate={(v) => validateNewPassword(v.next, v.repeat)}
          toPayload={(v) => ({ currentPassword: v.current, newPassword: v.next })}
          onSaved={() => {
            Alert.alert('Password Changed', 'Please sign in with your new password.');
            void logoutLocal();
          }}
        />
        <AddRecord
          compact
          destructive
          buttonTitle="Delete Account"
          formTitle="Delete Account"
          description="This permanently deletes your account, all your records and the backups on the server. It cannot be undone."
          saveLabel="Delete Forever"
          method="delete"
          endpoint="/users/me"
          fields={[{ key: 'password', label: 'Your Password', type: 'text', input: 'password', maxLength: 128 }]}
          toPayload={(v) => ({ password: v.password })}
          onSaved={() => {
            if (profile?.id) purgeQueueOf(profile.id);
            Alert.alert('Account Deleted', 'Your account and its data have been deleted.');
            void logoutLocal();
          }}
        />
      </View>
    </AppCard>
  );
};

const styles = StyleSheet.create({
  section: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  row: { flexDirection: 'row', gap: 8 },
});
