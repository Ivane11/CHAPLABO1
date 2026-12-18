import type { LabSettings } from '../types';
import { formatFcfa, roundMoney, type MonthSummary } from './calculations';

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatDateFr = (isoDate: string): string => {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const pctLabel = (value: number): string =>
  `${Number.isFinite(value) ? value.toLocaleString('fr-FR') : '0'} %`;

/**
 * Construit le document HTML autonome de la fiche comptable mensuelle
 * (imprimable en A4, sans dépendre de la feuille de style de l'application).
 */
export function buildAccountingSheetHtml(
  summary: MonthSummary,
  labSettings: LabSettings
): string {
  const activityRows =
    summary.activity.byExam.length > 0
      ? summary.activity.byExam
          .map(
            (row) => `<tr>
              <td>${escapeHtml(row.name)}</td>
              <td>${escapeHtml(row.category)}</td>
              <td class="num">${row.patientsCount}</td>
              <td class="num">${row.examCount}</td>
              <td class="num">${formatFcfa(row.unitPrice)}</td>
              <td class="num">${formatFcfa(row.revenue)}</td>
            </tr>`
          )
          .join('')
      : `<tr><td colspan="6" class="muted">Aucun examen facturable sur ce mois (les brouillons sont exclus).</td></tr>`;

  const prescriberRows =
    summary.prescribers.length > 0
      ? summary.prescribers
          .map(
            (row) => `<tr>
              <td>${escapeHtml(row.name)}</td>
              <td class="num">${row.dossiersCount}</td>
              <td class="num">${formatFcfa(row.revenue)}</td>
              <td class="num">${pctLabel(row.percentage)}${
                row.hasCustomPercentage ? ' <span class="tag">perso.</span>' : ''
              }</td>
              <td class="num">${formatFcfa(row.commission)}</td>
            </tr>`
          )
          .join('')
      : `<tr><td colspan="5" class="muted">Aucun prescripteur rattaché aux dossiers du mois.</td></tr>`;

  const payrollRows =
    summary.payrollLines.length > 0
      ? summary.payrollLines
          .map(
            (line) => `<tr>
              <td>${escapeHtml(line.name)}</td>
              <td>${escapeHtml(line.role || '—')}</td>
              <td>${line.status === 'PAYE' ? `Payé${line.paidAt ? ` le ${formatDateFr(line.paidAt)}` : ''}` : 'À payer'}</td>
              <td class="num">${formatFcfa(line.amount)}</td>
            </tr>`
          )
          .join('')
      : `<tr><td colspan="4" class="muted">Aucun salaire enregistré pour ce mois.</td></tr>`;

  const expenseRows =
    summary.expenses.length > 0
      ? summary.expenses
          .map((expense) => {
            const categoryLabel =
              expense.category === 'LOYER'
                ? 'Loyer'
                : expense.category === 'CONSOMMABLES'
                ? 'Consommables'
                : 'Autres charges';
            return `<tr>
              <td>${escapeHtml(expense.label)}</td>
              <td>${categoryLabel}</td>
              <td>${expense.status === 'PAYE' ? `Payé${expense.paidAt ? ` le ${formatDateFr(expense.paidAt)}` : ''}` : 'À payer'}</td>
              <td class="num">${formatFcfa(expense.amount)}</td>
            </tr>`;
          })
          .join('')
      : `<tr><td colspan="4" class="muted">Aucune charge saisie pour ce mois.</td></tr>`;

  const labName = labSettings?.labName || 'CHAPLAB';
  const labCenter = labSettings?.labCenter || '';
  const contactParts = [
    labSettings?.labAddress,
    labSettings?.labPhone,
    labSettings?.labEmail,
  ].filter(Boolean);
  const generatedAt = new Date().toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>Fiche comptable ${escapeHtml(summary.monthLabel)} — ${escapeHtml(labName)}</title>
<style>
  @page { size: A4 portrait; margin: 11mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    color: #0f172a;
    font-size: 10.5px;
    line-height: 1.4;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page { max-width: 190mm; margin: 0 auto; padding: 4mm 2mm; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #5832E5; padding-bottom: 10px; }
  .lab-name { font-size: 18px; font-weight: 800; letter-spacing: -0.02em; color: #1e1b4b; }
  .lab-center { font-size: 11px; font-weight: 600; color: #5b21b6; margin-top: 2px; }
  .lab-meta { font-size: 9.5px; color: #475569; margin-top: 4px; line-height: 1.5; }
  .doc-title { text-align: center; margin: 14px auto 12px; padding: 8px 14px; border: 1px solid #c4b5fd; border-radius: 8px; max-width: 130mm; background: #faf8ff; }
  .doc-title h1 { margin: 0; font-size: 15px; letter-spacing: 0.06em; text-transform: uppercase; color: #3b1e8f; }
  .doc-title .period { font-size: 11px; font-weight: 700; color: #334155; margin-top: 3px; }
  h2 { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #3b1e8f; margin: 16px 0 6px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 4.5px 7px; vertical-align: top; }
  th { background: #f1edff; color: #312e81; font-size: 9.5px; text-align: left; text-transform: uppercase; letter-spacing: 0.03em; }
  td.num, th.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  tr.total td { background: #f8fafc; font-weight: 700; }
  tr.highlight td { background: #eef2ff; font-weight: 800; color: #1e1b4b; }
  .muted { color: #94a3b8; font-style: italic; text-align: center; }
  .tag { display: inline-block; font-size: 8px; font-weight: 700; background: #ede9fe; color: #5b21b6; border-radius: 999px; padding: 1px 5px; }
  .two-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .notes { border: 1px solid #cbd5e1; border-radius: 6px; padding: 7px 9px; white-space: pre-wrap; min-height: 34px; font-size: 10px; }
  .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 26px; }
  .signature { border-top: 1px solid #94a3b8; padding-top: 5px; font-size: 9.5px; color: #475569; text-align: center; }
  footer { margin-top: 18px; border-top: 1px solid #e2e8f0; padding-top: 6px; display: flex; justify-content: space-between; font-size: 8.5px; color: #64748b; }
  @media print { .page { max-width: none; padding: 0; } h2 { break-after: avoid; } table { break-inside: auto; } tr { break-inside: avoid; } }
</style>
</head>
<body>
<div class="page">
  <header>
    <div>
      <div class="lab-name">${escapeHtml(labName)}</div>
      ${labCenter ? `<div class="lab-center">${escapeHtml(labCenter)}</div>` : ''}
      <div class="lab-meta">
        ${contactParts.length > 0 ? escapeHtml(contactParts.join(' · ')) : ''}
        ${labSettings?.labAgrement ? `<br />Agrément : ${escapeHtml(labSettings.labAgrement)}` : ''}
      </div>
    </div>
    <div class="lab-meta" style="text-align:right">
      <div><strong>Édité le</strong> ${escapeHtml(generatedAt)}</div>
      <div><strong>Période</strong> ${escapeHtml(summary.monthLabel)}</div>
    </div>
  </header>

  <div class="doc-title">
    <h1>Fiche comptable mensuelle</h1>
    <div class="period">${escapeHtml(summary.monthLabel)}</div>
  </div>

  <h2>1. Synthèse financière</h2>
  <table>
    <tbody>
      <tr><td>Chiffre d'affaires des examens (${summary.examCount} acte${summary.examCount > 1 ? 's' : ''})</td><td class="num">${formatFcfa(summary.examRevenue)}</td></tr>
      <tr><td>Autres recettes</td><td class="num">${formatFcfa(summary.otherRevenue)}</td></tr>
      <tr><td>Ajustement de recettes</td><td class="num">${formatFcfa(summary.adjustment)}</td></tr>
      <tr class="total"><td>Chiffre d'affaires total</td><td class="num">${formatFcfa(summary.totalRevenue)}</td></tr>
      <tr><td>Part médecin (${pctLabel(summary.doctorPercentage)} du CA)</td><td class="num">- ${formatFcfa(summary.doctorShare)}</td></tr>
      <tr><td>Ristournes prescripteurs</td><td class="num">- ${formatFcfa(summary.prescriberCommissions)}</td></tr>
      <tr><td>Salaires & charges du personnel</td><td class="num">- ${formatFcfa(summary.payrollTotal)}</td></tr>
      <tr><td>Loyer, consommables & autres charges</td><td class="num">- ${formatFcfa(summary.expensesTotal)}</td></tr>
      <tr class="total"><td>Total des charges et prélèvements</td><td class="num">- ${formatFcfa(summary.totalCharges)}</td></tr>
      <tr class="highlight"><td>Résultat net du mois</td><td class="num">${formatFcfa(summary.netResult)}</td></tr>
      <tr><td>Dont reste à payer (salaires et charges)</td><td class="num">${formatFcfa(summary.totalUnpaid)}</td></tr>
    </tbody>
  </table>

  <h2>2. Activité et recettes par examen</h2>
  <table>
    <thead>
      <tr>
        <th>Examen</th><th>Catégorie</th><th class="num">Patients</th><th class="num">Actes</th><th class="num">Tarif</th><th class="num">Recette</th>
      </tr>
    </thead>
    <tbody>
      ${activityRows}
      <tr class="total"><td colspan="2">Total examens (${summary.examCount} actes · ${summary.nfsCount} NFS · ${summary.patientsCount} patients)</td><td class="num">${summary.patientsCount}</td><td class="num">${summary.examCount}</td><td></td><td class="num">${formatFcfa(summary.examRevenue)}</td></tr>
    </tbody>
  </table>
  ${summary.draftsExcluded > 0 ? `<div class="lab-meta">${summary.draftsExcluded} brouillon${summary.draftsExcluded > 1 ? 's' : ''} exclu${summary.draftsExcluded > 1 ? 's' : ''} du calcul.</div>` : ''}

  <h2>3. Ristournes prescripteurs</h2>
  <table>
    <thead>
      <tr><th>Prescripteur</th><th class="num">Dossiers</th><th class="num">CA généré</th><th class="num">Taux</th><th class="num">Ristourne</th></tr>
    </thead>
    <tbody>
      ${prescriberRows}
      <tr class="total"><td colspan="2">Total ristournes prescripteurs</td><td class="num">${formatFcfa(summary.prescribers.reduce((sum, row) => sum + row.revenue, 0))}</td><td></td><td class="num">${formatFcfa(summary.prescriberCommissions)}</td></tr>
    </tbody>
  </table>

  <h2>4. Charges du mois</h2>
  <div class="two-cols">
    <div>
      <table>
        <thead><tr><th>Salarié</th><th>Poste</th><th>Statut</th><th class="num">Montant</th></tr></thead>
        <tbody>
          ${payrollRows}
          <tr class="total"><td colspan="3">Total salaires</td><td class="num">${formatFcfa(summary.payrollTotal)}</td></tr>
        </tbody>
      </table>
    </div>
    <div>
      <table>
        <thead><tr><th>Charge</th><th>Catégorie</th><th>Statut</th><th class="num">Montant</th></tr></thead>
        <tbody>
          ${expenseRows}
          <tr class="total"><td colspan="3">Total loyer, consommables & autres</td><td class="num">${formatFcfa(summary.expensesTotal)}</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <h2>5. Observations</h2>
  <div class="notes">${summary.notes ? escapeHtml(summary.notes) : '<span class="muted">Aucune observation saisie pour ce mois.</span>'}</div>

  <div class="signatures">
    <div class="signature">Le Biologiste Responsable</div>
    <div class="signature">Le Comptable / La Direction</div>
  </div>

  <footer>
    <span>${escapeHtml(labName)}${labCenter ? ` — ${escapeHtml(labCenter)}` : ''}</span>
    <span>Fiche comptable ${escapeHtml(summary.monthLabel)} · Générée localement par CHAPLAB</span>
  </footer>
</div>
</body>
</html>`;
}

/** Imprime la fiche via une iframe isolée (aucune dépendance à window.open). */
export function printAccountingSheet(summary: MonthSummary, labSettings: LabSettings): void {
  const html = buildAccountingSheetHtml(summary, labSettings);
  const existing = document.getElementById('accounting-print-frame');
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'accounting-print-frame';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.srcdoc = html;
  iframe.onload = () => {
    const printWindow = iframe.contentWindow;
    if (!printWindow) {
      iframe.remove();
      return;
    }
    // Ne pas retirer l'iframe avant la fermeture réelle de la boîte
    // d'impression : le navigateur peut sinon perdre le document à imprimer.
    printWindow.onafterprint = () => iframe.remove();
    window.setTimeout(() => {
      try {
        printWindow.focus();
        printWindow.print();
      } catch {
        iframe.remove();
      }
    }, 120);
  };
  document.body.appendChild(iframe);
}

const csvCell = (value: string | number): string => {
  const text = String(value ?? '');
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Construit le CSV (séparateur « ; », compatible Excel français). */
export function buildAccountingCsv(summary: MonthSummary): string {
  const lines: Array<Array<string | number>> = [];
  lines.push(['CHAPLAB — Fiche comptable mensuelle', summary.monthLabel]);
  lines.push([]);
  lines.push(['Indicateur', 'Valeur']);
  lines.push(['Chiffre d’affaires examens', roundMoney(summary.examRevenue)]);
  lines.push(['Autres recettes', roundMoney(summary.otherRevenue)]);
  lines.push(['Ajustement', roundMoney(summary.adjustment)]);
  lines.push(['Chiffre d’affaires total', roundMoney(summary.totalRevenue)]);
  lines.push([`Part médecin (${summary.doctorPercentage} %)`, roundMoney(summary.doctorShare)]);
  lines.push(['Ristournes prescripteurs', roundMoney(summary.prescriberCommissions)]);
  lines.push(['Salaires', roundMoney(summary.payrollTotal)]);
  lines.push(['Loyer, consommables & autres charges', roundMoney(summary.expensesTotal)]);
  lines.push(['Total charges et prélèvements', roundMoney(summary.totalCharges)]);
  lines.push(['Résultat net', roundMoney(summary.netResult)]);
  lines.push(['Reste à payer', roundMoney(summary.totalUnpaid)]);
  lines.push([]);
  lines.push(['Activité par examen']);
  lines.push(['Examen', 'Catégorie', 'Patients', 'Actes', 'Tarif unitaire', 'Recette']);
  for (const row of summary.activity.byExam) {
    lines.push([row.name, row.category, row.patientsCount, row.examCount, row.unitPrice, row.revenue]);
  }
  lines.push(['Total', '', summary.patientsCount, summary.examCount, '', summary.examRevenue]);
  lines.push([]);
  lines.push(['Prescripteurs']);
  lines.push(['Prescripteur', 'Dossiers', 'CA généré', 'Taux (%)', 'Ristourne']);
  for (const row of summary.prescribers) {
    lines.push([row.name, row.dossiersCount, row.revenue, row.percentage, row.commission]);
  }
  lines.push([]);
  lines.push(['Salaires']);
  lines.push(['Employé', 'Poste', 'Statut', 'Montant']);
  for (const line of summary.payrollLines) {
    lines.push([line.name, line.role, line.status === 'PAYE' ? 'Payé' : 'À payer', line.amount]);
  }
  lines.push([]);
  lines.push(['Charges']);
  lines.push(['Libellé', 'Catégorie', 'Statut', 'Montant']);
  for (const expense of summary.expenses) {
    lines.push([
      expense.label,
      expense.category === 'LOYER'
        ? 'Loyer'
        : expense.category === 'CONSOMMABLES'
        ? 'Consommables'
        : 'Autres charges',
      expense.status === 'PAYE' ? 'Payé' : 'À payer',
      expense.amount,
    ]);
  }
  if (summary.notes) {
    lines.push([]);
    lines.push(['Observations', summary.notes]);
  }
  return lines.map((line) => line.map(csvCell).join(';')).join('\r\n');
}

export function exportAccountingCsv(summary: MonthSummary): void {
  const csv = `\uFEFF${buildAccountingCsv(summary)}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `CHAPLAB_Comptabilite_${summary.month}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
