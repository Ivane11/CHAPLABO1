import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserRound,
  Wallet,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { verifyAccountingCredentials } from '../../accounting/auth';

interface AccountingLoginProps {
  onSuccess: () => void;
  labName?: string;
}

export const AccountingLogin: React.FC<AccountingLoginProps> = ({
  onSuccess,
  labName = 'CHAPLAB',
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    // Petit délai de confort, l'authentification reste locale et instantanée.
    window.setTimeout(() => {
      if (verifyAccountingCredentials(username, password)) {
        onSuccess();
      } else {
        setError('Identifiant ou mot de passe comptabilité incorrect.');
        setIsSubmitting(false);
      }
    }, 350);
  };

  return (
    <div className="min-h-[620px] flex items-center justify-center py-6">
      <div className="w-full max-w-[940px] bg-white rounded-[32px] border border-slate-200/80 shadow-[0_25px_70px_-25px_rgba(15,23,42,0.18)] overflow-hidden grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Panneau d'identité comptable */}
        <div className="relative bg-gradient-to-br from-[#3B1E8F] via-[#5832E5] to-[#7C3AED] text-white p-8 sm:p-10 flex flex-col justify-between overflow-hidden">
          <div className="absolute -top-24 -right-20 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-28 -left-16 w-72 h-72 rounded-full bg-[#22D3EE]/20 blur-3xl pointer-events-none" />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.09]"
            style={{
              backgroundImage:
                'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />

          <div className="relative">
            <div className="flex items-center gap-3">
              <BrandLogo preset="crystal_cross" size="md" />
              <div>
                <div className="text-[17px] font-extrabold tracking-tight leading-none">{labName}</div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60 mt-1">
                  Espace comptabilité
                </div>
              </div>
            </div>

            <div className="mt-10">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center mb-4">
                <Calculator className="w-5 h-5" />
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-extrabold tracking-tight leading-tight">
                Pilotez les recettes
                <br />et les charges du laboratoire.
              </h2>
              <p className="text-[12px] text-white/70 mt-3 max-w-sm leading-relaxed">
                Un classeur de gestion dédié, alimenté par les dossiers réels : activité
                par examen, chiffre d'affaires, ristournes, salaires et résultat net.
              </p>
              <div className="mt-4 inline-flex max-w-full items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 font-mono text-[10px] text-white/85 backdrop-blur-sm">
                <span className="font-serif text-[12px] font-bold italic text-[#7DD3FC]">fx</span>
                <span className="truncate">= COMPTABILITE(recettes; ristournes; salaires; charges)</span>
              </div>
            </div>

            <ul className="mt-8 space-y-3 text-[12px] font-medium text-white/85">
              {[
                'Patients et actes par examen, NFS comprises',
                'Ristournes médecins & prescripteurs éditables',
                'Employés, loyer, consommables et reste à payer',
                'Fiche comptable mensuelle imprimable et exportable',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-white/15 border border-white/20 flex items-center justify-center shrink-0 mt-[1px]">
                    <ShieldCheck className="w-3 h-3" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-10 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-white/50">
            <Wallet className="w-3.5 h-3.5" />
            Données locales · mode hors ligne
          </div>
        </div>

        {/* Formulaire */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-8">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F2EEFF] border border-[#DDD6FE] text-[#5B21B6] text-[10px] font-bold uppercase tracking-wider mb-4">
              <Lock className="w-3 h-3" />
              Accès réservé
            </div>
            <h3 className="text-[24px] font-extrabold text-slate-900 tracking-tight">
              Connexion comptabilité
            </h3>
            <p className="text-[12px] text-slate-500 mt-1.5 leading-relaxed">
              Cet espace est indépendant du laboratoire. Utilisez les identifiants
              comptables fournis par la direction.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 mb-1.5">
                <span>Identifiant comptable</span>
                <span className="rounded border border-[#E4DEFF] bg-[#F2EEFF] px-1.5 py-px font-mono text-[8.5px] font-bold text-[#6D5BD0]">
                  B2
                </span>
              </label>
              <div className="relative">
                <UserRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  placeholder="Chapmed"
                  className="w-full h-11 rounded-xl border border-[#D8D3F0] bg-white pl-10 pr-3 text-[13px] text-slate-900 placeholder-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] outline-none transition-colors focus:border-[#5832E5] focus:ring-4 focus:ring-[#5832E5]/10"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 mb-1.5">
                <span>Mot de passe</span>
                <span className="rounded border border-[#E4DEFF] bg-[#F2EEFF] px-1.5 py-px font-mono text-[8.5px] font-bold text-[#6D5BD0]">
                  B3
                </span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••••"
                  className="w-full h-11 rounded-xl border border-[#D8D3F0] bg-white pl-10 pr-11 text-[13px] text-slate-900 placeholder-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] outline-none transition-colors focus:border-[#5832E5] focus:ring-4 focus:ring-[#5832E5]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11px] font-semibold text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-[1px]" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 rounded-xl bg-[#5832E5] hover:bg-[#4623C2] disabled:opacity-60 text-white text-[13px] font-bold shadow-md shadow-indigo-600/20 transition-all cursor-pointer smooth-press flex items-center justify-center gap-2"
            >
              <span>{isSubmitting ? 'Vérification…' : 'Ouvrir l’espace comptable'}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-[10px] text-slate-400 leading-relaxed">
            Accès local hors ligne. La comptabilité se reverrouille dès que vous
            quittez le module ou actualisez la page ; les dossiers médicaux ne
            sont jamais modifiés.
          </div>
        </div>
      </div>
    </div>
  );
};
