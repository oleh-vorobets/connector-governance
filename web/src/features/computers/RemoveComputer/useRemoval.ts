import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';
import { removeComputer } from './actions';
import type { IRemoveButtonProps, TRemoveResult } from './types';

type TAskToRemove = (computer: IRemoveButtonProps) => void;

export const RemovalContext = createContext<TAskToRemove | null>(null);

export function useAskToRemove() {
  const ask = useContext(RemovalContext);
  if (!ask) throw new Error('RemoveButton needs ComputerRemoval around it');
  return ask;
}

export function useRemoval() {
  const [computer, setComputer] = useState<IRemoveButtonProps>();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<TRemoveResult>();
  const [pending, startTransition] = useTransition();
  const messageRef = useRef<HTMLParagraphElement>(null);

  // The button that opened the dialog is gone together with its row.
  useEffect(() => {
    if (result === 'removed') messageRef.current?.focus();
  }, [result]);

  const ask: TAskToRemove = (next) => {
    setComputer(next);
    setResult(undefined);
    setOpen(true);
  };

  const confirm = () => {
    if (!computer) return;
    setResult(undefined);
    startTransition(async () => {
      const next = await removeComputer(computer.id);
      startTransition(() => {
        setResult(next);
        if (next === 'removed') setOpen(false);
      });
    });
  };

  const cancel = () => setOpen(false);

  return { computer, open, result, pending, messageRef, ask, confirm, cancel };
}
