import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { Spacing } from '../../theme/tokens';
import { apiErrorMessage } from '../../utils/apiError';
import { AddRecord, AddRecordProps } from './AddRecord';
import { AppButton } from './AppButton';
import { ConfirmDialog } from './StateViews';

interface RecordActionsProps {
  /** Form for changing the record; leave out when it can't be edited. */
  edit?: Omit<AddRecordProps, 'buttonTitle' | 'method' | 'compact'> & { buttonTitle?: string };
  remove?: { endpoint: string; title: string; message: string; label?: string };
}

/** Edit and Delete buttons for one record in a list. */
export const RecordActions: React.FC<RecordActionsProps> = ({ edit, remove }) => {
  const qc = useQueryClient();
  const [confirming, setConfirming] = useState(false);

  const removal = useMutation({
    mutationFn: async (endpoint: string) => (await apiClient.delete(endpoint)).data,
    networkMode: 'always',
    onSuccess: () => void qc.invalidateQueries(),
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not delete this record.')),
  });

  return (
    <View style={styles.row}>
      {edit && <AddRecord {...edit} buttonTitle={edit.buttonTitle ?? 'Edit'} method="put" compact />}
      {remove && (
        <>
          <AppButton
            title={remove.label ?? 'Delete'}
            variant="outline"
            loading={removal.isPending}
            onPress={() => setConfirming(true)}
            style={styles.button}
          />
          <ConfirmDialog
            visible={confirming}
            title={remove.title}
            message={remove.message}
            confirmLabel={remove.label ?? 'Delete'}
            destructive
            onCancel={() => setConfirming(false)}
            onConfirm={() => {
              setConfirming(false);
              removal.mutate(remove.endpoint);
            }}
          />
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: Spacing.sm },
  button: { flex: 1 },
});
