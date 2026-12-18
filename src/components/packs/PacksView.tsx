import React, { useMemo } from 'react';
import { Zap } from 'lucide-react';
import { ExamDefinition } from '../../types';
import {
  CLINICAL_PACKS,
  computePackPricing,
  formatFcfa,
} from '../../data/packs';

interface PacksViewProps {
  catalog: ExamDefinition[];
  onPrescribePack: (packId: string) => void;
}

export const PacksView: React.FC<PacksViewProps> = ({ catalog, onPrescribePack }) => {
  // Le prix de chaque pack est toujours recalculé à partir du catalogue
  // courant : toute modification du tarif d'un examen se répercute ici.
  const packs = useMemo(
    () => CLINICAL_PACKS.map((pack) => computePackPricing(pack, catalog)),
    [catalog]
  );

  return (
    <div className="space-y-10 pb-10">
      {/* View Header */}
      <div className="text-center pt-6 pb-2">
        <h2 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight text-slate-900 font-sans">
          Choisissez le Bilan Adapté
        </h2>
        <p className="text-[13px] text-slate-500 mt-2 font-medium">
          Regroupements standardisés pour prescriptions rapides, avec tarifs préférentiels.
          Les prix des packs suivent automatiquement le tarif des examens du catalogue.
        </p>
      </div>

      {/* Packs Showcase Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 px-4 sm:px-6 lg:px-8 max-w-[1200px] mx-auto">
        {packs.map((pricing) => {
          const pack = pricing.pack;
          const isHighlighted = pack.id === 'PACK_BPN';

          return (
            <div
              key={pack.id}
              className={`relative glass-panel transition-all overflow-hidden flex flex-col justify-between ${
                pack.id === 'PACK_BPN'
                  ? 'bg-gradient-to-br from-[#E0FF5F] to-[#F1FF9F] text-slate-900 border-white/50 shadow-xl transform xl:-translate-y-4'
                  : pack.id === 'BILAN_METABOLIQUE'
                  ? 'bg-gradient-to-br from-[#FFE5E5] to-[#FFF0E5] text-slate-900 border-white/50'
                  : 'bg-gradient-to-br from-[#E5F5FF] to-[#F0F8FF] text-slate-900 border-white/50'
              }`}
            >
              {isHighlighted && (
                <div className="absolute top-0 left-0 right-0 flex justify-center">
                  <div className="bg-slate-900 text-[#E0FF5F] text-[11px] font-bold uppercase tracking-wider px-6 py-1.5 rounded-b-2xl shadow-sm">
                    {pack.highlight}
                  </div>
                </div>
              )}

              <div className={`p-8 ${isHighlighted ? 'pt-10' : 'pt-8'}`}>
                {/* Title & Desc */}
                <h3 className="text-[20px] font-extrabold tracking-tight leading-snug text-slate-900">
                  {pack.title}
                </h3>
                <p className="text-[13px] mt-2 font-medium leading-relaxed min-h-[60px] text-slate-600/90">
                  {pack.description}
                </p>

                {/* Price */}
                <div className="mt-6 mb-8">
                  <div
                    className="text-[13px] font-bold line-through mb-1 text-slate-500"
                    title="Somme des tarifs des examens contenus"
                  >
                    {formatFcfa(pricing.subtotal)}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[32px] font-extrabold tracking-tight leading-none text-slate-900">
                      {pricing.price.toLocaleString('fr-FR')}
                    </span>
                    <span className="text-[13px] font-bold text-slate-600">
                      FCFA
                    </span>
                  </div>
                  <div className="mt-2 text-[11px] font-semibold text-slate-600/80">
                    {pricing.includedExams.length} examen
                    {pricing.includedExams.length > 1 ? 's' : ''} · remise{' '}
                    {pack.discountPercentage} % (−{formatFcfa(pricing.discountAmount)})
                  </div>
                </div>

                {/* Select Button */}
                <button
                  type="button"
                  onClick={() => onPrescribePack(pack.id)}
                  className={`w-full py-3.5 rounded-full text-[14px] font-bold transition-all shadow-sm cursor-pointer smooth-press mb-8 ${
                    pack.id === 'PACK_BPN'
                      ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-900/20'
                      : 'bg-slate-900 hover:bg-slate-800 text-white shadow-slate-900/20'
                  }`}
                >
                  Sélectionner ce Pack
                </button>

                {/* Divider Line */}
                <div className="h-px w-full mb-6 bg-slate-900/10" />

                {/* Features : un tarif par examen, issus du catalogue courant */}
                <div className="space-y-4">
                  <div className="text-[13px] font-bold text-slate-900">
                    Analyses incluses :
                  </div>
                  <div className="space-y-2.5">
                    {pricing.includedExams.map((exam) => (
                      <div
                        key={exam.id}
                        className="flex items-start justify-between gap-3 text-[13px] font-medium leading-snug"
                      >
                        <div className="flex items-start gap-3">
                          <Zap
                            className="w-4 h-4 shrink-0 mt-0.5 text-slate-700"
                            fill="currentColor"
                          />
                          <span className="text-slate-700">{exam.label}</span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] font-bold text-slate-700/80">
                          {exam.missing ? 'Non configuré' : formatFcfa(exam.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-900/10 flex items-center justify-between text-[12px] font-bold text-slate-900">
                    <span>Total des examens</span>
                    <span>{formatFcfa(pricing.subtotal)}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
