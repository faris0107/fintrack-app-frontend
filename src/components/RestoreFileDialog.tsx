import React from 'react';
import { useRestoreBackup } from '../hooks/useRestoreBackup';
import { useBackupStore } from '../store/backupStore';
import { ConfirmDialog } from './ui/StateViews';

/** Shown above every screen, because the app may have locked while the file picker was open. */
export const RestoreFileDialog: React.FC = () => {
  const { picked, setPicked } = useBackupStore();
  const restore = useRestoreBackup();
  return (
    <ConfirmDialog
      visible={!!picked}
      title="Restore Backup"
      message={`Bring back everything in "${picked?.name ?? ''}" that you have deleted since? Records you still have are not changed.`}
      confirmLabel="Restore"
      onCancel={() => setPicked(null)}
      onConfirm={() => {
        if (picked) restore.mutate({ envelope: picked.envelope });
        setPicked(null);
      }}
    />
  );
};
