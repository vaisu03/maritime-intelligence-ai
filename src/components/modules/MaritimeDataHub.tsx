import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { StatusText } from '@/src/components/common/StatusText';
import { useMaritime } from '@/src/context/MaritimeContext';
import {
  buildInvoiceFromCsv,
  buildShipmentFromCsv,
  buildVesselFromCsv,
  CsvParseReport,
  getSampleCsvTemplate,
  validateAndCleanCsv,
} from '@/src/services/csvService';
import { ImportTargetEntity } from '@/src/types/maritime';
import { formatTimestamp } from '@/src/utils/formatters';

export const MaritimeDataHub: React.FC = () => {
  const { state, currentUser, commitCsvImport, can } = useMaritime();
  const [targetEntity, setTargetEntity] = useState<ImportTargetEntity>('vessels');
  const [fileName, setFileName] = useState<string>('');
  const [parseReport, setParseReport] = useState<CsvParseReport | null>(null);
  const [commitSuccessMsg, setCommitSuccessMsg] = useState<string>('');

  const canImport = can('data-hub', 'import_data');

  const existingIds = useMemo(() => {
    if (targetEntity === 'vessels') return new Set(state.vessels.map((v) => v.id));
    if (targetEntity === 'invoices') return new Set(state.invoices.map((i) => i.invoiceNumber));
    return new Set(state.shipments.map((s) => s.id));
  }, [state.invoices, state.shipments, state.vessels, targetEntity]);

  const validPortIds = useMemo(() => new Set(state.ports.map((p) => p.id)), [state.ports]);
  const validVesselIds = useMemo(() => new Set(state.vessels.map((v) => v.id)), [state.vessels]);

  const runValidation = (csvContent: string, name: string, entity: ImportTargetEntity) => {
    setCommitSuccessMsg('');
    setFileName(name);
    const report = validateAndCleanCsv(csvContent, entity, existingIds, validPortIds, validVesselIds);
    setParseReport(report);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      runValidation(content, file.name, targetEntity);
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    const sample = getSampleCsvTemplate(targetEntity);
    runValidation(sample, `sample_${targetEntity}_batch.csv`, targetEntity);
  };

  const handleDownloadSample = () => {
    const sample = getSampleCsvTemplate(targetEntity);
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `template_${targetEntity}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCommit = () => {
    if (!parseReport || !canImport) return;
    const validRows = parseReport.rows.filter((r) => r.isValid);
    if (validRows.length === 0) return;

    const status =
      parseReport.errorRows === 0
        ? 'Committed'
        : validRows.length > 0
          ? 'Partial Commit'
          : 'Failed Validation';

    const importRecord = {
      id: `IMP-2026-${Math.floor(100 + Math.random() * 899)}`,
      fileName: fileName || `manual_${targetEntity}.csv`,
      targetEntity,
      uploadedBy: currentUser.name,
      uploadedAt: new Date().toISOString(),
      totalRows: parseReport.totalRows,
      validRows: parseReport.validRows,
      cleanedFields: parseReport.cleanedFields,
      errorRows: parseReport.errorRows,
      status: status as 'Committed' | 'Partial Commit' | 'Failed Validation',
      summary: `${parseReport.validRows} valid rows imported; ${parseReport.cleanedFields} fields normalized; ${parseReport.errorRows} rows skipped.`,
    };

    if (targetEntity === 'vessels') {
      commitCsvImport({
        importRecord,
        vessels: validRows.map((r) => buildVesselFromCsv(r.cleaned)),
      });
    } else if (targetEntity === 'invoices') {
      commitCsvImport({
        importRecord,
        invoices: validRows.map((r) => buildInvoiceFromCsv(r.cleaned)),
      });
    } else {
      commitCsvImport({
        importRecord,
        shipments: validRows.map((r) => buildShipmentFromCsv(r.cleaned)),
      });
    }

    setCommitSuccessMsg(
      `Imported ${parseReport.validRows} validated ${targetEntity} records into the live workspace store.`
    );
    setParseReport(null);
    setFileName('');
  };

  return (
    <div className="space-y-6">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#102F3B]">Maritime Data Hub &amp; CSV Ingestion Pipeline</h2>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            Upload CSV batches, inspect schema validation &amp; automated cleaning, and commit verified records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadSample}
            className="ocean-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#087F83]" />
            <span>Download Template</span>
          </button>
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#20B9B0]/40 bg-[#E8F4F2] px-3 py-1.5 text-xs font-medium text-[#063F40] hover:bg-[#087F83] hover:text-white transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Load Sample Batch</span>
          </button>
        </div>
      </div>

      {commitSuccessMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#16A085]/30 bg-[#E8F4F2] px-5 py-3.5 text-xs font-medium text-[#063F40]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A085]" />
          <span>{commitSuccessMsg}</span>
        </div>
      )}

      {/* Upload & Schema Selector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="ocean-card p-6">
          <h3 className="text-sm font-semibold text-[#102F3B]">1. Target Dataset Schema</h3>
          <p className="mt-1 text-xs text-[#4A6873]">Select which maritime entity the CSV batch maps to.</p>

          <div className="mt-4 space-y-2">
            {(
              [
                { id: 'vessels', label: 'Vessels Registry', hint: 'id, name, type, flag, capacityDwt, dailyOperatingCostUsd' },
                { id: 'invoices', label: 'Vendor Invoices', hint: 'invoiceNumber, vendor, vesselId, amountUsd, dueDate' },
                { id: 'shipments', label: 'Cargo Shipments', hint: 'id, vesselId, originPortId, destinationPortId, weightMt' },
              ] as const
            ).map((opt) => (
              <label
                key={opt.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                  targetEntity === opt.id
                    ? 'border-[#087F83] bg-[#E8F4F2]/75'
                    : 'border-[#D9E6E5] bg-white hover:bg-[#F3F7F7]'
                }`}
              >
                <input
                  type="radio"
                  name="targetEntity"
                  checked={targetEntity === opt.id}
                  onChange={() => {
                    setTargetEntity(opt.id);
                    setParseReport(null);
                  }}
                  className="mt-0.5 accent-[#087F83]"
                />
                <div>
                  <div className="text-xs font-semibold text-[#102F3B]">{opt.label}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#4A6873]">{opt.hint}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="ocean-card p-6 lg:col-span-2">
          <h3 className="text-sm font-semibold text-[#102F3B]">2. Upload CSV File</h3>
          <p className="mt-1 text-xs text-[#4A6873]">
            Client-side parser trims whitespace, strips currency formatting, normalizes MM/DD/YYYY dates to ISO-8601, and checks foreign keys.
          </p>

          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#087F83]/45 bg-[#E8F4F2]/40 px-6 py-10 text-center transition-colors hover:border-[#087F83] hover:bg-[#E8F4F2]/75">
            <Upload className="h-7 w-7 text-[#087F83]" />
            <span className="mt-2 text-xs font-semibold text-[#102F3B]">
              {fileName ? `Loaded: ${fileName}` : 'Choose a .csv file or click "Load Sample Batch" above'}
            </span>
            <span className="mt-1 text-[11px] text-[#4A6873]">RFC-4180 CSV · Max preview 500 rows</span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              disabled={!canImport}
              className="hidden"
            />
          </label>

          {!canImport && (
            <div className="mt-3 flex items-center gap-2 text-xs text-[#B45309]">
              <AlertCircle className="h-4 w-4" />
              <span>Your current role ({currentUser.role}) has read-only access to the Data Hub.</span>
            </div>
          )}
        </div>
      </div>

      {/* Validation & Cleaning Summary */}
      {parseReport && (
        <div className="ocean-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#102F3B]">3. Validation &amp; Cleaning Summary</h3>
              <p className="mt-0.5 text-xs text-[#4A6873]">
                File: <span className="font-mono">{fileName}</span> · Target: {targetEntity}
              </p>
            </div>
            {canImport && (
              <button
                type="button"
                disabled={parseReport.validRows === 0}
                onClick={handleCommit}
                className="ocean-btn-primary px-4 py-2 text-xs font-medium disabled:opacity-40"
              >
                Commit {parseReport.validRows} Valid Row{parseReport.validRows === 1 ? '' : 's'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[#D9E6E5] bg-[#F3F7F7] p-3.5">
              <div className="text-[11px] text-[#4A6873]">Total Rows Parsed</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#102F3B] tabular-nums">
                {parseReport.totalRows}
              </div>
            </div>
            <div className="ocean-mist-surface rounded-xl p-3.5">
              <div className="text-[11px] text-[#063F40]">Valid Rows Ready</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#16A085] tabular-nums">
                {parseReport.validRows}
              </div>
            </div>
            <div className="rounded-xl border border-[#D9E6E5] bg-[#F3F7F7] p-3.5">
              <div className="text-[11px] text-[#4A6873]">Auto-Cleaned Fields</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#087F83] tabular-nums">
                {parseReport.cleanedFields}
              </div>
            </div>
            <div className="rounded-xl border border-[#F59E0B]/30 bg-amber-50/50 p-3.5">
              <div className="text-[11px] text-[#B45309]">Rejected Error Rows</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#D97706] tabular-nums">
                {parseReport.errorRows}
              </div>
            </div>
          </div>

          {/* Preview Table */}
          <div className="overflow-x-auto rounded-xl border border-[#D9E6E5]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                  <th className="px-4 py-2.5 font-medium">Row</th>
                  <th className="px-3 py-2.5 font-medium">Validation</th>
                  {parseReport.headers.slice(0, 6).map((h) => (
                    <th key={h} className="px-3 py-2.5 font-mono font-medium">
                      {h}
                    </th>
                  ))}
                  <th className="px-4 py-2.5 font-medium">Cleaning / Error Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F4F2]">
                {parseReport.rows.map((row) => (
                  <tr key={row.rowNumber} className={row.isValid ? 'bg-white' : 'bg-red-50/40'}>
                    <td className="px-4 py-2.5 font-mono text-[#4A6873]">#{row.rowNumber}</td>
                    <td className="px-3 py-2.5">
                      <StatusText status={row.isValid ? 'Committed' : 'Failed Validation'} />
                    </td>
                    {parseReport.headers.slice(0, 6).map((h) => (
                      <td key={h} className="px-3 py-2.5 font-mono text-[#102F3B]">
                        {row.cleaned[h] || '—'}
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-[11px]">
                      {row.issues.length === 0 ? (
                        <span className="text-slate-400">Clean</span>
                      ) : (
                        row.issues.map((iss, idx) => (
                          <div
                            key={idx}
                            className={iss.severity === 'error' ? 'text-[#B91C1C]' : 'text-[#087F83]'}
                          >
                            [{iss.column}] {iss.message}
                          </div>
                        ))
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Import History */}
      <div className="ocean-card overflow-hidden">
        <div className="border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-4">
          <h3 className="text-sm font-semibold text-[#102F3B]">Dataset Import History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                <th className="px-5 py-3 font-medium">Batch ID</th>
                <th className="px-3 py-3 font-medium">File Name</th>
                <th className="px-3 py-3 font-medium">Target</th>
                <th className="px-3 py-3 font-medium">Uploaded By</th>
                <th className="px-3 py-3 text-right font-medium">Valid / Total</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8F4F2]">
              {state.datasetImports.map((imp) => (
                <tr key={imp.id} className="transition-colors hover:bg-[#F3F7F7]">
                  <td className="px-5 py-3 font-mono font-medium text-[#063F40]">{imp.id}</td>
                  <td className="px-3 py-3 font-mono text-[#102F3B]">{imp.fileName}</td>
                  <td className="px-3 py-3 capitalize text-[#4A6873]">{imp.targetEntity}</td>
                  <td className="px-3 py-3 text-[#4A6873]">
                    {imp.uploadedBy} · <span className="text-slate-400">{formatTimestamp(imp.uploadedAt)}</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {imp.validRows} / {imp.totalRows}
                  </td>
                  <td className="px-3 py-3">
                    <StatusText status={imp.status} />
                  </td>
                  <td className="px-5 py-3 text-[#4A6873]">{imp.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
