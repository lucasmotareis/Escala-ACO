import type { ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes, ReactNode } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Button as BaseButton } from '@base-ui/react/button';
import { Input as BaseInput } from '@base-ui/react/input';
import { Dialog } from '@base-ui/react/dialog';
import { Select as BaseSelect } from '@base-ui/react/select';
import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { Check, ChevronDown, Info, SearchX, X } from 'lucide-react';
import { tokens } from './theme.stylex';

export function Button({ variant = 'primary', compact, fullWidth, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; compact?: boolean; fullWidth?: boolean }) {
  return <BaseButton {...props} {...stylex.props(s.button, s[variant], compact && s.compact, fullWidth && s.fullWidth)}>{children}</BaseButton>;
}

export function Badge({ tone = 'neutral', children }: { tone?: 'blue' | 'green' | 'amber' | 'red' | 'neutral'; children: ReactNode }) {
  return <span {...stylex.props(s.badge, s[tone])}>{children}</span>;
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  // Commit native date/time picker input immediately, before a sibling control rerenders.
  if (props.type === 'date' || props.type === 'time') {
    return <input {...props} onInput={event => { props.onInput?.(event); props.onChange?.({ ...event, target: event.currentTarget }); }} {...stylex.props(s.input)} />;
  }
  return <BaseInput {...props} {...stylex.props(s.input)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} {...stylex.props(s.input, s.textarea)} />;
}

export function Field({ label, htmlFor, required, hint, error, children }: { label: string; htmlFor?: string; required?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return <div {...stylex.props(s.field)}><label htmlFor={htmlFor} {...stylex.props(s.label)}>{label}{required && <span aria-hidden="true" {...stylex.props(s.required)}> *</span>}</label>{children}{hint && <span id={htmlFor ? `${htmlFor}-hint` : undefined} {...stylex.props(s.hint)}>{hint}</span>}{error && <span id={htmlFor ? `${htmlFor}-error` : undefined} {...stylex.props(s.error)}>{error}</span>}</div>;
}

export function Select({ value, onValueChange, options, ariaLabel, id }: { value: string; onValueChange: (value: string) => void; options: { value: string; label: string }[]; ariaLabel: string; id?: string }) {
  return <BaseSelect.Root value={value} onValueChange={(val) => val !== null && onValueChange(val)} items={options}>
    <BaseSelect.Trigger id={id} aria-label={ariaLabel} {...stylex.props(s.select)}><BaseSelect.Value /><BaseSelect.Icon><ChevronDown size={15} /></BaseSelect.Icon></BaseSelect.Trigger>
    <BaseSelect.Portal><BaseSelect.Positioner sideOffset={6} {...stylex.props(s.positioner)}><BaseSelect.Popup {...stylex.props(s.selectPopup)}><BaseSelect.List>{options.map((option) => <BaseSelect.Item key={option.value} value={option.value} className={(state) => stylex.props(s.option, state.highlighted && s.optionHighlighted).className}><BaseSelect.ItemText>{option.label}</BaseSelect.ItemText><BaseSelect.ItemIndicator><Check size={16} /></BaseSelect.ItemIndicator></BaseSelect.Item>)}</BaseSelect.List></BaseSelect.Popup></BaseSelect.Positioner></BaseSelect.Portal>
  </BaseSelect.Root>;
}

export function Checkbox({ checked, onCheckedChange, disabled, ariaLabel }: { checked: boolean; onCheckedChange: (checked: boolean) => void; disabled?: boolean; ariaLabel: string }) {
  return <BaseCheckbox.Root checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} aria-label={ariaLabel} {...stylex.props(s.checkTarget)}><span {...stylex.props(s.checkBox, checked && s.checkSelected)}><BaseCheckbox.Indicator><Check size={15} strokeWidth={3} /></BaseCheckbox.Indicator></span></BaseCheckbox.Root>;
}

export function Modal({ open, onOpenChange, title, description, children, footer, wide }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal><Dialog.Backdrop {...stylex.props(s.backdrop)} /><Dialog.Popup {...stylex.props(s.popup, wide && s.widePopup)}>
    <div {...stylex.props(s.modalHeader)}><div><Dialog.Title {...stylex.props(s.modalTitle)}>{title}</Dialog.Title>{description && <Dialog.Description {...stylex.props(s.modalDescription)}>{description}</Dialog.Description>}</div><Dialog.Close aria-label="Fechar janela" {...stylex.props(s.close)}><X size={21} /></Dialog.Close></div>
    <div {...stylex.props(s.modalBody)}>{children}</div>{footer && <div {...stylex.props(s.modalFooter)}>{footer}</div>}
  </Dialog.Popup></Dialog.Portal></Dialog.Root>;
}

export function Notice({ tone = 'blue', children }: { tone?: 'blue' | 'amber' | 'red' | 'green'; children: ReactNode }) {
  return <div {...stylex.props(s.notice, s[tone])}><Info size={18} {...stylex.props(s.noShrink)} /><div>{children}</div></div>;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div {...stylex.props(s.empty)}><div {...stylex.props(s.emptyIcon)}>{icon ?? <SearchX size={28} />}</div><h3 {...stylex.props(s.emptyTitle)}>{title}</h3><p {...stylex.props(s.emptyDescription)}>{description}</p>{action}</div>;
}

const s = stylex.create({
  button: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingInline: 17, paddingBlock: 10, fontSize: 13, fontWeight: 600, lineHeight: 1.4, borderRadius: 8, borderWidth: 1, borderStyle: 'solid', flexShrink: 0, transition: 'background-color 140ms ease, border-color 140ms ease', textDecoration: 'none' },
  primary: { backgroundColor: { default: tokens.blue, ':hover': tokens.blueHover }, color: 'white', borderColor: tokens.blue },
  secondary: { backgroundColor: { default: 'white', ':hover': tokens.bg }, color: tokens.text, borderColor: tokens.border },
  ghost: { backgroundColor: { default: 'transparent', ':hover': tokens.blueSoft }, color: tokens.blue, borderColor: 'transparent' },
  danger: { backgroundColor: { default: tokens.red, ':hover': '#8d2332' }, color: 'white', borderColor: tokens.red },
  compact: { paddingInline: 12, paddingBlock: 8, fontSize: 12 },
  fullWidth: { width: '100%' },
  badge: { display: 'inline-flex', alignItems: 'center', gap: 5, paddingInline: 8, paddingBlock: 4, borderRadius: 5, fontSize: 10, fontWeight: 700, lineHeight: 1.4, letterSpacing: '0.015em', width: 'fit-content' },
  blue: { backgroundColor: tokens.blueSoft, color: tokens.blue },
  green: { backgroundColor: tokens.greenSoft, color: tokens.green },
  amber: { backgroundColor: tokens.amberSoft, color: tokens.amber },
  red: { backgroundColor: tokens.redSoft, color: tokens.red },
  neutral: { backgroundColor: '#f0f3f7', color: '#59697f' },
  field: { display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0 },
  label: { color: tokens.text, fontSize: 12, fontWeight: 600 },
  required: { color: tokens.red },
  hint: { color: tokens.muted, fontSize: 12 },
  error: { color: tokens.red, fontSize: 12 },
  input: { width: '100%', backgroundColor: tokens.surface, color: tokens.text, minHeight: 44, borderWidth: 1, borderStyle: 'solid', borderColor: tokens.inputBorder, borderRadius: 8, paddingInline: 12, paddingBlock: 10, fontSize: 13, lineHeight: 1.5, outlineOffset: 2 },
  textarea: { minHeight: 100, resize: 'vertical' },
  select: { display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center', width: '100%', minHeight: 44, paddingInline: 12, paddingBlock: 10, backgroundColor: tokens.surface, borderWidth: 1, borderStyle: 'solid', borderColor: tokens.inputBorder, borderRadius: 8, color: tokens.text, fontSize: 12, textAlign: 'left' },
  positioner: { zIndex: 80 },
  selectPopup: { backgroundColor: tokens.surface, borderRadius: 9, borderWidth: 1, borderStyle: 'solid', borderColor: tokens.border, boxShadow: '0 10px 30px #152c511a', minWidth: 'var(--anchor-width)', maxHeight: 'min(320px, var(--available-height))', overflowY: 'auto', padding: 5 },
  option: { minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingInline: 10, paddingBlock: 8, borderRadius: 5, fontSize: 13, cursor: 'pointer', outline: 'none', userSelect: 'none' },
  optionHighlighted: { backgroundColor: tokens.blueSoft, color: tokens.blue },
  checkTarget: { height: 44, width: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', borderWidth: 0, borderRadius: 6, flexShrink: 0 },
  checkBox: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 20, width: 20, borderRadius: 5, borderWidth: 1.5, borderStyle: 'solid', borderColor: '#a6b4c7', color: 'white', backgroundColor: 'white' },
  checkSelected: { backgroundColor: tokens.blue, borderColor: tokens.blue },
  backdrop: { position: 'fixed', inset: 0, backgroundColor: '#0c1c37a3', backdropFilter: 'blur(3px)', zIndex: 50 },
  popup: { position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 'calc(100% - 32px)', maxWidth: 600, maxHeight: 'calc(100dvh - 40px)', backgroundColor: tokens.surface, borderRadius: 18, boxShadow: '0 24px 90px #071c3940', zIndex: 60, display: 'flex', flexDirection: 'column', outline: 'none', overflow: 'hidden' },
  widePopup: { maxWidth: 800 },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, padding: { default: 24, '@media (max-width: 480px)': 16 }, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: tokens.border },
  modalTitle: { fontSize: 21, fontWeight: 700, letterSpacing: '-0.025em', margin: 0 },
  modalDescription: { marginTop: 5, color: tokens.muted, fontSize: 13 },
  close: { width: 44, height: 44, display: 'flex', justifyContent: 'center', alignItems: 'center', borderWidth:0,borderStyle:'none', borderRadius: 8, backgroundColor: { default: tokens.bg, ':hover': tokens.blueSoft }, color: tokens.muted, flexShrink: 0 },
  modalBody: { padding: { default: 24, '@media (max-width: 480px)': 16 }, overflowY: 'auto', overscrollBehavior: 'contain' },
  modalFooter: { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10, padding: { default: '16px 24px', '@media (max-width: 480px)': 16 }, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: tokens.border, backgroundColor: '#fafbfd' },
  notice: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 9, fontSize: 12, lineHeight: 1.7 },
  noShrink: { flexShrink: 0, marginTop: 2 },
  empty: { padding: '48px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: tokens.border, borderRadius: 14, backgroundColor: tokens.surface },
  emptyIcon: { color: tokens.blue, backgroundColor: tokens.blueSoft, padding: 15, borderRadius: 14 },
  emptyTitle: { fontSize: 18, letterSpacing: '-0.02em' },
  emptyDescription: { maxWidth: 380, fontSize: 13, color: tokens.muted, marginBottom: 6 },
});
