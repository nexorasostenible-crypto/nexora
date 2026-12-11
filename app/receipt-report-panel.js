'use client';

import { useState } from 'react';
import SavingsPlanDetail from './savings-plan-detail';
import { buildReceiptReport, receiptReport } from '../lib/receipt-report.mjs';

export default function ReceiptReportPanel({ receipt, suggestions, canDownload = true }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const unit = receipt.service === 'luz' ? 'kWh' : 'm³';
  const tips = [...suggestions, 'Al final de la semana, revisa qué cambio pudiste mantener y repítelo hasta que llegue el siguiente recibo.'];
  const report = receiptReport(receipt, tips);

  async function download(format) {
    setBusy(format);
    setError('');
    try {
      const {bytes, type, extension} = await buildReceiptReport(report, format);
      const url = URL.createObjectURL(new Blob([bytes], { type }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'REBUSKA-informe-de-ahorro.' + extension;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError('No se pudo generar el informe. Vuelve a intentar la descarga.');
    } finally {
      setBusy('');
    }
  }

  return <>
    <dl className="receipt-report-values">{report.values.map(([label,value]) => <div key={label}>
      <dt>{label}</dt><dd>{value}</dd>
    </div>)}</dl>
    {receipt.service === 'luz' && <p>Los {unit} indican cuánta electricidad usaste durante los días de este recibo.</p>}
    {Number.isFinite(receipt.target) ? <SavingsPlanDetail {...receipt} tariff={receipt.tariff ?? ''} suggestions={tips} /> : <>
      <h3>Qué puedes hacer esta semana</h3>
      <ol>{tips.map(tip => <li key={tip}>{tip}</li>)}</ol>
    </>}
    <p>{report.followUp}</p>
    {canDownload && <div className="receipt-options" aria-label="Descargar informe">
      <button type="button" className="secondary" onClick={() => download('pdf')} disabled={!!busy}>{busy === 'pdf' ? 'Preparando PDF…' : 'Descargar PDF'}</button>
      <button type="button" className="secondary" onClick={() => download('word')} disabled={!!busy}>{busy === 'word' ? 'Preparando Word…' : 'Descargar Word'}</button>
    </div>}
    {error && <p role="alert">{error}</p>}
  </>;
}
