// Talim Saathi adaptation of shadcn/ui's New York Dialog (MIT).
// https://ui.shadcn.com/r/styles/new-york-v4/dialog.json
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Icon } from './icon.jsx';
import { motion, useReducedMotion } from 'motion/react';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

export function DialogContent({ children, closeLabel }) {
  const reducedMotion = useReducedMotion();
  const transition = reducedMotion
    ? { duration: 0 }
    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] };

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="studio-guide-backdrop" data-slot="dialog-overlay" />
      <DialogPrimitive.Content asChild data-slot="dialog-content">
        <motion.div
          className="studio-guide-dialog"
          initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={transition}
        >
          {children}
          <DialogPrimitive.Close className="studio-guide-close" aria-label={closeLabel} data-slot="dialog-close">
            <Icon name="x" size={20} />
          </DialogPrimitive.Close>
        </motion.div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
