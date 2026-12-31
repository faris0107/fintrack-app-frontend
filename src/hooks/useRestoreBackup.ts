import { Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { apiErrorMessage } from '../utils/apiError';

/** Restores a backup kept on the server (by id) or one from a file (its contents). */
export function useRestoreBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (source: { id: string } | { envelope: object }) =>
      (
        await apiClient.post(
          'id' in source ? `/backups/${source.id}/restore` : '/backups/restore',
          { ...('envelope' in source && { envelope: source.envelope }), confirmRestore: true },
          { timeout: 120000 },
        )
      ).data,
    onSuccess: ({ total }) => {
      void qc.invalidateQueries();
      Alert.alert(
        'Restore Complete',
        total > 0
          ? `${total} deleted ${total === 1 ? 'record was' : 'records were'} brought back.`
          : 'Nothing was missing. You still have everything in this backup.',
      );
    },
    onError: (err) => Alert.alert('Restore Failed', apiErrorMessage(err, 'Could not restore this backup.')),
  });
}
