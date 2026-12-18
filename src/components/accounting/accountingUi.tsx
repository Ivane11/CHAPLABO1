import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { CheckCircle2, Inbox } from 'lucide-react';

export const accountingInputClass =
  'w-full h-10 rounded-[10px] border border-[#D8D3F0] bg-white px-3 text-[12.5px] font-semibold text-slate-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] outline-none transition-all placeholder:font-medium placeholder:text-slate-300 focus:border-[#5832E5] focus:bg-[#FDFCFF] focus:ring-4 focus:ring-[#5832E5]/10';

export const accountingLabelClass =
  'block text-[11px] font-bold text-slate-600 mb-1.5';

export const accountingSelectClass =
  'h-10 rounded-[10px] border border-[#D8D3F0] bg-white px-3 text-[12.5px] font-bold text-slate-700 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] outline-none transition-all focus:border-[#5832E5] focus:ring-4 focus:ring-[#5832E5]/10 cursor-pointer';

export const accountingTextareaClass =
  'w-full rounded-[10px] border border-[#D8D3F0] bg-white px-3 py-2.5 text-[12.5px] font-medium text-slate-800 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] outline-none transition-all placeholder:text-slate-300 focus:border-[#5832E5] focus:bg-[#FDFCFF] focus:ring-4 focus:ring-[#5832E5]/10 resize-y';

export type KpiTone = 'violet' | 'blue' | 'pink' | 'amber' | 'emerald' | 'rose';

interface ToneStyle {
  card: string;
  accent: string;
  label: string;
  icon: string;
  value: string;
  hint: string;
  orb: string;
}

const KPI_TONES: Record<KpiTone, ToneStyle> = {
  violet: {
    card: 'border-[#DDD6FE] bg-gradient-to-br from-[#F0EBFF] via-[#F8F6FF] to-white',
    accent: 'from-[#4C1D95] via-[#5832E5] to-[#A78BFA]',
    label: 'text-[#4C1D95]',
    icon: 'border-[#DDD6FE] bg-white text-[#5B21B6]',
    value: 'text-[#2E1065]',
    hint: 'text-[#6D5BD0]',
    orb: 'bg-[#C4B5FD]/50',
  },
  blue: {
    card: 'border-[#BFDBFE] bg-gradient-to-br from-[#E4F0FF] via-[#F3F9FF] to-white',
    accent: 'from-[#1E3A8A] via-[#2563EB] to-[#7DD3FC]',
    label: 'text-[#1E40AF]',
    icon: 'border-[#BFDBFE] bg-white text-[#1D4ED8]',
    value: 'text-[#172554]',
    hint: 'text-[#4B7BC9]',
    orb: 'bg-[#93C5FD]/50',
  },
  pink: {
    card: 'border-[#FBCFE8] bg-gradient-to-br from-[#FDEBF5] via-[#FFF5FA] to-white',
    accent: 'from-[#9D174D] via-[#DB2777] to-[#F9A8D4]',
    label: 'text-[#BE185D]',
    icon: 'border-[#FBCFE8] bg-white text-[#BE185D]',
    value: 'text-[#831843]',
    hint: 'text-[#C4659A]',
    orb: 'bg-[#F9A8D4]/50',
  },
  amber: {
    card: 'border-[#FDE68A] bg-gradient-to-br from-[#FFF4D6] via-[#FFFBEB] to-white',
    accent: 'from-[#92400E] via-[#F59E0B] to-[#FDE68A]',
    label: 'text-[#92400E]',
    icon: 'border-[#FDE68A] bg-white text-[#B45309]',
    value: 'text-[#78350F]',
    hint: 'text-[#B78333]',
    orb: 'bg-[#FDE68A]/60',
  },
  emerald: {
    card: 'border-[#A7F3D0] bg-gradient-to-br from-[#E1FBF0] via-[#F2FEF9] to-white',
    accent: 'from-[#065F46] via-[#10B981] to-[#6EE7B7]',
    label: 'text-[#065F46]',
    icon: 'border-[#A7F3D0] bg-white text-[#047857]',
    value: 'text-[#064E3B]',
    hint: 'text-[#3F9B7D]',
    orb: 'bg-[#6EE7B7]/45',
  },
  rose: {
    card: 'border-[#FECDD3] bg-gradient-to-br from-[#FFE9EC] via-[#FFF5F6] to-white',
    accent: 'from-[#881337] via-[#E11D48] to-[#FDA4AF]',
    label: 'text-[#9F1239]',
    icon: 'border-[#FECDD3] bg-white text-[#BE123C]',
    value: 'text-[#881337]',
    hint: 'text-[#C25B72]',
    orb: 'bg-[#FDA4AF]/45',
  },
};

interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone: KpiTone;
  onClick?: () => void;
  cellRef?: string;
}

export const AccountingKpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  onClick,
  cellRef,
}) => {
  const styles = KPI_TONES[tone];
  const content = (
    <>
      <div className={`pointer-events-none absolute -bottom-10 -right-8 h-24 w-24 rounded-full blur-2xl ${styles.orb}`} />
      <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${styles.accent}`} />
      <div className="relative flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {cellRef && (
            <span className="rounded border border-white/90 bg-white/80 px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-[#7C6FD6] shadow-sm">
              {cellRef}
            </span>
          )}
          <span className={`text-[11.5px] font-bold leading-tight ${styles.label}`}>
            {label}
          </span>
        </div>
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border shadow-sm ${styles.icon}`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="relative mt-3">
        <div className={`text-[22px] font-extrabold leading-none tracking-tight tabular-nums ${styles.value}`}>
          {value}
        </div>
        {hint && (
          <div className={`mt-1.5 text-[10px] font-semibold leading-tight ${styles.hint}`}>
            {hint}
          </div>
        )}
      </div>
    </>
  );

  const className = `sheet-card group relative flex min-h-[132px] flex-col justify-between overflow-hidden rounded-[22px] border p-4 text-left shadow-[0_16px_34px_-26px_rgba(59,30,143,0.5)] transition-all ${styles.card}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${className} cursor-pointer smooth-press hover:-translate-y-1 hover:shadow-[0_22px_40px_-24px_rgba(59,30,143,0.55)]`}
      >
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
};

export const AccountingMiniStat: React.FC<{
  label: string;
  value: string;
  hint?: string;
  tone?: KpiTone;
  cell?: string;
  icon?: LucideIcon;
}> = ({ label, value, hint, tone = 'violet', cell, icon: Icon }) => {
  const styles = KPI_TONES[tone];
  return (
    <div
      className={`relative overflow-hidden rounded-[16px] border px-3.5 py-3 shadow-[0_10px_24px_-20px_rgba(59,30,143,0.5)] ${styles.card}`}
    >
      <div className={`absolute inset-y-0 left-0 w-1 bg-gradient-to-b ${styles.accent}`} />
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[9.5px] font-extrabold uppercase tracking-wider ${styles.label}`}>
          {label}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {cell && (
            <span className="rounded border border-white/90 bg-white/80 px-1.5 py-px font-mono text-[8px] font-bold text-[#7C6FD6]">
              {cell}
            </span>
          )}
          {Icon && <Icon className={`h-3.5 w-3.5 ${styles.label} opacity-70`} />}
        </span>
      </div>
      <div className={`mt-1.5 text-[15px] font-extrabold leading-tight tabular-nums ${styles.value}`}>
        {value}
      </div>
      {hint && <div className={`mt-0.5 text-[10px] font-semibold ${styles.hint}`}>{hint}</div>}
    </div>
  );
};

interface PanelProps {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export const AccountingPanel: React.FC<PanelProps> = ({
  title,
  subtitle,
  actions,
  children,
  className = '',
  bodyClassName = '',
}) => (
  <section
    className={`relative overflow-hidden rounded-[26px] border border-white/90 bg-white/85 shadow-[0_22px_55px_-32px_rgba(59,30,143,0.38)] backdrop-blur-xl ${className}`}
  >
    {(title || actions) && (
      <div className="flex flex-col gap-3 border-b border-[#EEEAFB] bg-gradient-to-r from-[#F8F6FF] via-white to-white px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 h-9 w-1.5 shrink-0 rounded-full bg-gradient-to-b from-[#5832E5] to-[#22D3EE]" />
          <div>
            {title && (
              <h3 className="font-sans text-[15.5px] font-extrabold tracking-tight text-slate-900">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="mt-0.5 max-w-2xl text-[11.5px] leading-snug text-slate-500">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>
        )}
      </div>
    )}
    <div className={`p-4 sm:p-5 ${bodyClassName}`}>{children}</div>
  </section>
);

interface FormCardProps {
  tone?: KpiTone;
  step?: string;
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

const FORM_TONES: Record<
  KpiTone,
  { shell: string; header: string; icon: string; step: string; title: string; sub: string; footer: string; glow: string }
> = {
  violet: {
    shell: 'border-[#DDD6FE] bg-white',
    header: 'bg-gradient-to-r from-[#EDE9FE] via-[#F5F2FF] to-white',
    icon: 'from-[#4C1D95] via-[#5832E5] to-[#8B5CF6]',
    step: 'border-[#DDD6FE] bg-white/85 text-[#5B21B6]',
    title: 'text-[#2E1065]',
    sub: 'text-[#6D5BD0]',
    footer: 'border-[#EDE9FE] bg-[#FAF8FF]',
    glow: 'bg-[#A78BFA]/30',
  },
  blue: {
    shell: 'border-[#BFDBFE] bg-white',
    header: 'bg-gradient-to-r from-[#DBEAFE] via-[#EFF6FF] to-white',
    icon: 'from-[#1E40AF] via-[#2563EB] to-[#38BDF8]',
    step: 'border-[#BFDBFE] bg-white/85 text-[#1D4ED8]',
    title: 'text-[#172554]',
    sub: 'text-[#3B6BC7]',
    footer: 'border-[#DBEAFE] bg-[#F5FAFF]',
    glow: 'bg-[#93C5FD]/35',
  },
  pink: {
    shell: 'border-[#FBCFE8] bg-white',
    header: 'bg-gradient-to-r from-[#FCE7F3] via-[#FDF2F8] to-white',
    icon: 'from-[#9D174D] via-[#DB2777] to-[#F472B6]',
    step: 'border-[#FBCFE8] bg-white/85 text-[#BE185D]',
    title: 'text-[#831843]',
    sub: 'text-[#B85C92]',
    footer: 'border-[#FBCFE8] bg-[#FFF5FA]',
    glow: 'bg-[#F9A8D4]/35',
  },
  amber: {
    shell: 'border-[#FDE68A] bg-white',
    header: 'bg-gradient-to-r from-[#FEF3C7] via-[#FFFBEB] to-white',
    icon: 'from-[#92400E] via-[#F59E0B] to-[#FBBF24]',
    step: 'border-[#FDE68A] bg-white/85 text-[#B45309]',
    title: 'text-[#78350F]',
    sub: 'text-[#A9782E]',
    footer: 'border-[#FDE68A] bg-[#FFFDF5]',
    glow: 'bg-[#FDE68A]/45',
  },
  emerald: {
    shell: 'border-[#A7F3D0] bg-white',
    header: 'bg-gradient-to-r from-[#D1FAE5] via-[#ECFDF5] to-white',
    icon: 'from-[#065F46] via-[#10B981] to-[#34D399]',
    step: 'border-[#A7F3D0] bg-white/85 text-[#047857]',
    title: 'text-[#064E3B]',
    sub: 'text-[#3F8F76]',
    footer: 'border-[#A7F3D0] bg-[#F4FFFA]',
    glow: 'bg-[#6EE7B7]/40',
  },
  rose: {
    shell: 'border-[#FECDD3] bg-white',
    header: 'bg-gradient-to-r from-[#FFE4E6] via-[#FFF1F2] to-white',
    icon: 'from-[#881337] via-[#E11D48] to-[#FB7185]',
    step: 'border-[#FECDD3] bg-white/85 text-[#BE123C]',
    title: 'text-[#881337]',
    sub: 'text-[#B8566A]',
    footer: 'border-[#FECDD3] bg-[#FFF7F8]',
    glow: 'bg-[#FDA4AF]/35',
  },
};

export const AccountingFormCard: React.FC<FormCardProps> = ({
  tone = 'violet',
  step = 'Formulaire de saisie',
  icon: Icon,
  title,
  subtitle,
  children,
  footer,
  className = '',
}) => {
  const styles = FORM_TONES[tone];
  return (
    <section
      className={`relative overflow-hidden rounded-[24px] border-2 shadow-[0_24px_55px_-32px_rgba(59,30,143,0.5)] ${styles.shell} ${className}`}
    >
      <div
        className={`relative flex items-start gap-3 border-b border-black/[0.04] px-4 py-3.5 sm:px-5 ${styles.header}`}
      >
        <div className={`pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full blur-2xl ${styles.glow}`} />
        <div
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br text-white shadow-lg ${styles.icon}`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="relative min-w-0">
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-[0.12em] ${styles.step}`}
          >
            {step}
          </span>
          <h4 className={`mt-1.5 text-[15px] font-extrabold leading-tight tracking-tight ${styles.title}`}>
            {title}
          </h4>
          {subtitle && (
            <p className={`mt-0.5 text-[11px] font-medium leading-snug ${styles.sub}`}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
      <div className="sheet-paper relative px-4 py-4 sm:px-5">{children}</div>
      {footer && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 sm:px-5 ${styles.footer}`}
        >
          {footer}
        </div>
      )}
    </section>
  );
};

export const AccountingField: React.FC<{
  label: string;
  cell?: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ label, cell, required, hint, className = '', children }) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 flex items-center justify-between gap-2">
      <span className="text-[11px] font-bold text-slate-600">
        {label}
        {required && <span className="text-rose-500"> *</span>}
      </span>
      {cell && (
        <span className="rounded border border-[#E4DEFF] bg-[#F2EEFF] px-1.5 py-px font-mono text-[8.5px] font-bold text-[#6D5BD0]">
          {cell}
        </span>
      )}
    </span>
    {children}
    {hint && (
      <span className="mt-1 block text-[10px] leading-snug text-slate-400">{hint}</span>
    )}
  </label>
);

export const AccountingSavedBadge: React.FC<{ children?: React.ReactNode }> = ({
  children = 'Enregistré',
}) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[10px] font-bold text-[#047857]">
    <CheckCircle2 className="h-3.5 w-3.5" />
    {children}
  </span>
);

interface EmptyStateProps {
  title: string;
  description?: string;
}

export const AccountingEmptyState: React.FC<EmptyStateProps> = ({ title, description }) => (
  <div className="sheet-paper flex flex-col items-center justify-center rounded-[18px] border border-dashed border-[#D9D2FB] px-4 py-10 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4DEFF] bg-white text-[#8B7FD6] shadow-sm">
      <Inbox className="h-5 w-5" />
    </div>
    <div className="text-[13px] font-bold text-slate-700">{title}</div>
    {description && (
      <div className="mt-1 max-w-sm text-[11px] leading-relaxed text-slate-400">
        {description}
      </div>
    )}
  </div>
);

interface StatusPillProps {
  status: 'A_PAYER' | 'PAYE';
  onClick?: () => void;
  title?: string;
}

export const AccountingStatusPill: React.FC<StatusPillProps> = ({ status, onClick, title }) => {
  const paid = status === 'PAYE';
  const className = `inline-flex items-center justify-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold transition-colors ${
    paid
      ? 'border-[#A7F3D0] bg-[#D1FAE5] text-[#047857]'
      : 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]'
  } ${onClick ? 'cursor-pointer hover:brightness-95' : ''}`;
  const content = (
    <>
      <span
        className={`h-1.5 w-1.5 rounded-full ${paid ? 'bg-[#10B981]' : 'bg-[#F59E0B]'}`}
      />
      {paid ? 'Payé' : 'À payer'}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={title} className={className}>
        {content}
      </button>
    );
  }
  return (
    <span className={className} title={title}>
      {content}
    </span>
  );
};

export const AccountingTag: React.FC<{
  children: React.ReactNode;
  tone?: 'slate' | 'violet' | 'emerald' | 'amber' | 'blue';
}> = ({ children, tone = 'slate' }) => {
  const tones = {
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
    violet: 'bg-[#F2EEFF] text-[#5B21B6] border-[#DDD6FE]',
    emerald: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    amber: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    blue: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  } as const;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide ${tones[tone]}`}
    >
      {children}
    </span>
  );
};

/* ── Grille de feuille de calcul (style tableur) ─────────────────── */

export const accountingGridTable = 'w-full border-collapse text-left text-[12px]';

export const sheetColLettersRowClass = 'bg-[#F5F2FF]';
export const sheetCornerClass =
  'w-9 border-b border-r border-[#E6E1FA] bg-[#ECE7FF] px-1 py-1.5 text-center font-mono text-[8.5px] font-bold text-[#9B8FE0]';
export const sheetColLetterClass =
  'border-b border-r border-[#E6E1FA] px-2 py-1 text-center font-mono text-[9px] font-bold text-[#8B7FD6] last:border-r-0';
export const sheetHeadRowClass = 'bg-[#FBF9FF]';
export const sheetThClass =
  'border-b border-r border-[#E6E1FA] px-2.5 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-[#4C1D95] last:border-r-0';
export const sheetRowNumClass =
  'w-9 border-b border-r border-[#ECE9FB] bg-[#FAF8FF] px-1 py-2.5 text-center font-mono text-[9px] font-bold text-[#A79CE0]';
export const sheetTdClass =
  'border-b border-r border-[#F1EEFB] px-2.5 py-2.5 align-middle last:border-r-0';
export const sheetFootRowClass = 'bg-gradient-to-r from-[#F1EDFF] via-[#F7F4FF] to-[#FAF8FF]';
export const sheetFootTdClass =
  'border-r border-t-2 border-t-[#C4B5FD] border-r-[#E6E1FA] px-2.5 py-2.5 last:border-r-0';

export const AccountingTableShell: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`overflow-x-auto rounded-[18px] border border-[#E4DEFF] bg-white shadow-[0_14px_34px_-28px_rgba(59,30,143,0.5)] ${className}`}
  >
    {children}
  </div>
);

export const SheetColLetters: React.FC<{ columns: string[] }> = ({ columns }) => (
  <tr className={sheetColLettersRowClass}>
    <th className={sheetCornerClass} aria-hidden="true" />
    {columns.map((letter) => (
      <th key={letter} className={sheetColLetterClass}>
        {letter}
      </th>
    ))}
  </tr>
);

export const formatNumber = (value: number): string =>
  Math.round(Number.isFinite(value) ? value : 0).toLocaleString('fr-FR');
