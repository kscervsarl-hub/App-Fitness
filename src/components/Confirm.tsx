import { AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';
import { create } from 'zustand';
import { Button, Modal } from './ui';

interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface ConfirmState {
  options: ConfirmOptions | null;
  resolve: ((v: boolean) => void) | null;
}

const useConfirmStore = create<ConfirmState>(() => ({ options: null, resolve: null }));

/** Boîte de confirmation asynchrone : `if (await confirm({...})) …` */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirmStore.getState().resolve?.(false);
    useConfirmStore.setState({ options, resolve });
  });
}

export function ConfirmHost() {
  const { options, resolve } = useConfirmStore();
  const close = (v: boolean) => {
    resolve?.(v);
    useConfirmStore.setState({ options: null, resolve: null });
  };
  if (!options) return null;
  return (
    <Modal
      open
      onClose={() => close(false)}
      title={options.title}
      footer={
        <div className="flex gap-2">
          <Button block onClick={() => close(false)}>
            {options.cancelLabel ?? 'Annuler'}
          </Button>
          <Button block variant={options.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>
            {options.confirmLabel ?? 'Confirmer'}
          </Button>
        </div>
      }
    >
      <div className="flex gap-3">
        {options.danger && <AlertTriangle className="mt-0.5 shrink-0 text-danger" size={22} />}
        <div className="text-muted">{options.message}</div>
      </div>
    </Modal>
  );
}
