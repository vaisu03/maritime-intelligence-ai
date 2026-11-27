import {
  ImportTargetEntity,
  ImportValidationIssue,
  Invoice,
  InvoiceCategory,
  InvoiceStatus,
  OperationalStatus,
  MaintenanceStatus,
  Shipment,
  ShipmentStatus,
  Vessel,
  VesselType,
} from '@/src/types/maritime';

export interface ParsedCsvRow {
  rowNumber: number;
  raw: Record<string, string>;
  cleaned: Record<string, string>;
  isValid: boolean;
  issues: ImportValidationIssue[];
}

export interface CsvParseReport {
  headers: string[];
  rows: ParsedCsvRow[];
  totalRows: number;
  validRows: number;
  errorRows: number;
  cleanedFields: number;
  issues: ImportValidationIssue[];
}

export function parseCsvText(csvText: string): { headers: string[]; records: Array<Record<string, string>> } {
  const rows: string[][] = [];
  let currentField = '';
  let currentRow: string[] = [];
  let inQuotes = false;

  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return { headers: [], records: [] };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentField += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      currentRow.push(currentField);
      currentField = '';
    } else if (char === '\n' && !inQuotes) {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  if (rows.length === 0) return { headers: [], records: [] };
  const headers = rows[0].map((h) => h.trim());
  const records: Array<Record<string, string>> = [];

  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    if (values.every((v) => v.trim() === '')) continue;
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = values[idx] ?? '';
    });
    records.push(obj);
  }

  return { headers, records };
}

function normalizeDate(raw: string): { value: string; wasCleaned: boolean; valid: boolean } {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { value: trimmed, wasCleaned: trimmed !== raw, valid: true };
  }
  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const [, m, d, y] = slashMatch;
    const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    return { value: iso, wasCleaned: true, valid: true };
  }
  return { value: trimmed, wasCleaned: false, valid: false };
}

function normalizeNumber(raw: string): { value: string; numeric: number; wasCleaned: boolean; valid: boolean } {
  const stripped = raw.replace(/[$,\s]/g, '').trim();
  const num = Number(stripped);
  const valid = stripped.length > 0 && !Number.isNaN(num) && Number.isFinite(num);
  return {
    value: valid ? String(num) : raw.trim(),
    numeric: num,
    wasCleaned: valid && stripped !== raw,
    valid,
  };
}

export function validateAndCleanCsv(
  csvText: string,
  targetEntity: ImportTargetEntity,
  existingIds: Set<string>,
  validPortIds: Set<string>,
  validVesselIds: Set<string>
): CsvParseReport {
  const { headers, records } = parseCsvText(csvText);
  const allIssues: ImportValidationIssue[] = [];
  const seenInFile = new Set<string>();
  const parsedRows: ParsedCsvRow[] = [];

  const requiredMap: Record<ImportTargetEntity, string[]> = {
    vessels: ['id', 'name', 'type', 'flag', 'capacityDwt', 'buildYear', 'dailyOperatingCostUsd'],
    invoices: ['invoiceNumber', 'vendor', 'vesselId', 'category', 'amountUsd', 'issueDate', 'dueDate', 'status'],
    shipments: ['id', 'vesselId', 'originPortId', 'destinationPortId', 'cargoType', 'weightMt', 'departureDate', 'expectedArrival', 'status'],
  };

  const requiredCols = requiredMap[targetEntity];

  records.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // 1-indexed including header
    const cleaned: Record<string, string> = {};
    const rowIssues: ImportValidationIssue[] = [];
    let hasError = false;

    headers.forEach((h) => {
      const rawVal = rawRow[h] ?? '';
      const trimmed = rawVal.trim();
      if (trimmed !== rawVal && rawVal !== '') {
        rowIssues.push({
          rowNumber,
          column: h,
          severity: 'cleaned',
          message: 'Trimmed leading/trailing whitespace',
          originalValue: rawVal,
          resolvedValue: trimmed,
        });
      }
      cleaned[h] = trimmed;
    });

    for (const col of requiredCols) {
      if (!cleaned[col] || cleaned[col].length === 0) {
        hasError = true;
        rowIssues.push({
          rowNumber,
          column: col,
          severity: 'error',
          message: `Missing required field "${col}"`,
          originalValue: rawRow[col] ?? '',
        });
      }
    }

    if (targetEntity === 'vessels') {
      const id = cleaned.id;
      if (id && (existingIds.has(id) || seenInFile.has(id))) {
        hasError = true;
        rowIssues.push({
          rowNumber,
          column: 'id',
          severity: 'error',
          message: `Duplicate Vessel ID "${id}"`,
          originalValue: id,
        });
      }
      if (id) seenInFile.add(id);

      if (cleaned.capacityDwt) {
        const cap = normalizeNumber(cleaned.capacityDwt);
        if (!cap.valid || cap.numeric <= 0) {
          hasError = true;
          rowIssues.push({ rowNumber, column: 'capacityDwt', severity: 'error', message: 'Invalid positive DWT capacity', originalValue: cleaned.capacityDwt });
        } else {
          if (cap.wasCleaned) {
            rowIssues.push({ rowNumber, column: 'capacityDwt', severity: 'cleaned', message: 'Removed formatting separators', originalValue: cleaned.capacityDwt, resolvedValue: cap.value });
          }
          cleaned.capacityDwt = cap.value;
        }
      }

      if (cleaned.dailyOperatingCostUsd) {
        const opex = normalizeNumber(cleaned.dailyOperatingCostUsd);
        if (!opex.valid || opex.numeric <= 0) {
          hasError = true;
          rowIssues.push({ rowNumber, column: 'dailyOperatingCostUsd', severity: 'error', message: 'Invalid daily operating cost', originalValue: cleaned.dailyOperatingCostUsd });
        } else {
          if (opex.wasCleaned) {
            rowIssues.push({ rowNumber, column: 'dailyOperatingCostUsd', severity: 'cleaned', message: 'Normalized currency string to numeric USD', originalValue: cleaned.dailyOperatingCostUsd, resolvedValue: opex.value });
          }
          cleaned.dailyOperatingCostUsd = opex.value;
        }
      }
    }

    if (targetEntity === 'invoices') {
      const invNum = cleaned.invoiceNumber;
      if (invNum && (existingIds.has(invNum) || seenInFile.has(invNum))) {
        hasError = true;
        rowIssues.push({ rowNumber, column: 'invoiceNumber', severity: 'error', message: `Duplicate Invoice Number "${invNum}"`, originalValue: invNum });
      }
      if (invNum) seenInFile.add(invNum);

      if (cleaned.vesselId && !validVesselIds.has(cleaned.vesselId)) {
        hasError = true;
        rowIssues.push({ rowNumber, column: 'vesselId', severity: 'error', message: `Unknown Vessel ID "${cleaned.vesselId}"`, originalValue: cleaned.vesselId });
      }

      if (cleaned.amountUsd) {
        const amt = normalizeNumber(cleaned.amountUsd);
        if (!amt.valid || amt.numeric <= 0) {
          hasError = true;
          rowIssues.push({ rowNumber, column: 'amountUsd', severity: 'error', message: 'Invalid invoice USD amount', originalValue: cleaned.amountUsd });
        } else {
          if (amt.wasCleaned) {
            rowIssues.push({ rowNumber, column: 'amountUsd', severity: 'cleaned', message: 'Normalized currency format', originalValue: cleaned.amountUsd, resolvedValue: amt.value });
          }
          cleaned.amountUsd = amt.value;
        }
      }

      for (const dateCol of ['issueDate', 'dueDate'] as const) {
        if (cleaned[dateCol]) {
          const dt = normalizeDate(cleaned[dateCol]);
          if (!dt.valid) {
            hasError = true;
            rowIssues.push({ rowNumber, column: dateCol, severity: 'error', message: 'Invalid date (use YYYY-MM-DD or MM/DD/YYYY)', originalValue: cleaned[dateCol] });
          } else {
            if (dt.wasCleaned) {
              rowIssues.push({ rowNumber, column: dateCol, severity: 'cleaned', message: 'Normalized date to ISO YYYY-MM-DD', originalValue: cleaned[dateCol], resolvedValue: dt.value });
            }
            cleaned[dateCol] = dt.value;
          }
        }
      }
    }

    if (targetEntity === 'shipments') {
      const id = cleaned.id;
      if (id && (existingIds.has(id) || seenInFile.has(id))) {
        hasError = true;
        rowIssues.push({ rowNumber, column: 'id', severity: 'error', message: `Duplicate Shipment ID "${id}"`, originalValue: id });
      }
      if (id) seenInFile.add(id);

      if (cleaned.vesselId && !validVesselIds.has(cleaned.vesselId)) {
        hasError = true;
        rowIssues.push({ rowNumber, column: 'vesselId', severity: 'error', message: `Unknown Vessel ID "${cleaned.vesselId}"`, originalValue: cleaned.vesselId });
      }
      if (cleaned.originPortId && !validPortIds.has(cleaned.originPortId)) {
        hasError = true;
        rowIssues.push({ rowNumber, column: 'originPortId', severity: 'error', message: `Unknown Origin Port "${cleaned.originPortId}"`, originalValue: cleaned.originPortId });
      }
      if (cleaned.destinationPortId && !validPortIds.has(cleaned.destinationPortId)) {
        hasError = true;
        rowIssues.push({ rowNumber, column: 'destinationPortId', severity: 'error', message: `Unknown Destination Port "${cleaned.destinationPortId}"`, originalValue: cleaned.destinationPortId });
      }
      if (cleaned.weightMt) {
        const wt = normalizeNumber(cleaned.weightMt);
        if (!wt.valid || wt.numeric <= 0) {
          hasError = true;
          rowIssues.push({ rowNumber, column: 'weightMt', severity: 'error', message: 'Invalid cargo weight (MT)', originalValue: cleaned.weightMt });
        } else {
          if (wt.wasCleaned) {
            rowIssues.push({ rowNumber, column: 'weightMt', severity: 'cleaned', message: 'Normalized weight formatting', originalValue: cleaned.weightMt, resolvedValue: wt.value });
          }
          cleaned.weightMt = wt.value;
        }
      }
      for (const dateCol of ['departureDate', 'expectedArrival'] as const) {
        if (cleaned[dateCol]) {
          const dt = normalizeDate(cleaned[dateCol]);
          if (!dt.valid) {
            hasError = true;
            rowIssues.push({ rowNumber, column: dateCol, severity: 'error', message: 'Invalid date (use YYYY-MM-DD or MM/DD/YYYY)', originalValue: cleaned[dateCol] });
          } else {
            if (dt.wasCleaned) {
              rowIssues.push({ rowNumber, column: dateCol, severity: 'cleaned', message: 'Normalized date to ISO YYYY-MM-DD', originalValue: cleaned[dateCol], resolvedValue: dt.value });
            }
            cleaned[dateCol] = dt.value;
          }
        }
      }
    }

    allIssues.push(...rowIssues);
    parsedRows.push({
      rowNumber,
      raw: rawRow,
      cleaned,
      isValid: !hasError,
      issues: rowIssues,
    });
  });

  const validRows = parsedRows.filter((r) => r.isValid).length;
  const errorRows = parsedRows.length - validRows;
  const cleanedFields = allIssues.filter((i) => i.severity === 'cleaned').length;

  return {
    headers,
    rows: parsedRows,
    totalRows: parsedRows.length,
    validRows,
    errorRows,
    cleanedFields,
    issues: allIssues,
  };
}

export function buildVesselFromCsv(cleaned: Record<string, string>): Vessel {
  const validTypes: VesselType[] = ['Container Ship', 'Bulk Carrier', 'Oil Tanker', 'LNG Carrier', 'Ro-Ro Cargo'];
  const type = validTypes.includes(cleaned.type as VesselType) ? (cleaned.type as VesselType) : 'Container Ship';
  const opStatus: OperationalStatus = (['Active', 'In Port', 'Maintenance', 'Laid Up'].includes(cleaned.operationalStatus)
    ? cleaned.operationalStatus
    : 'Active') as OperationalStatus;
  const maintStatus: MaintenanceStatus = (['Up to Date', 'Due Soon', 'In Drydock', 'Inspection Required'].includes(cleaned.maintenanceStatus)
    ? cleaned.maintenanceStatus
    : 'Up to Date') as MaintenanceStatus;

  return {
    id: cleaned.id,
    name: cleaned.name,
    type,
    flag: cleaned.flag,
    capacityDwt: Number(cleaned.capacityDwt),
    buildYear: Number(cleaned.buildYear) || 2020,
    operationalStatus: opStatus,
    maintenanceStatus: maintStatus,
    homePortId: cleaned.homePortId || 'PRT-RTM',
    lastInspectionDate: cleaned.lastInspectionDate || '2026-10-01',
    specs: {
      imoNumber: cleaned.imoNumber || `IMO ${Math.floor(9700000 + Math.random() * 200000)}`,
      lengthOverallMeters: Number(cleaned.lengthOverallMeters) || 280,
      beamMeters: Number(cleaned.beamMeters) || 44,
      maxDraftMeters: Number(cleaned.maxDraftMeters) || 14.5,
      mainEngineKw: Number(cleaned.mainEngineKw) || 28000,
      serviceSpeedKnots: Number(cleaned.serviceSpeedKnots) || 17.5,
      dailyOperatingCostUsd: Number(cleaned.dailyOperatingCostUsd),
    },
    updatedAt: new Date().toISOString(),
  };
}

export function buildInvoiceFromCsv(cleaned: Record<string, string>): Invoice {
  const validCats: InvoiceCategory[] = ['Bunkering & Fuel', 'Port Dues & Pilotage', 'Vessel Maintenance', 'Crew & Provisions', 'Stevedoring & Cargo'];
  const category = validCats.includes(cleaned.category as InvoiceCategory) ? (cleaned.category as InvoiceCategory) : 'Port Dues & Pilotage';
  const validStatuses: InvoiceStatus[] = ['Paid', 'Pending', 'Overdue', 'Disputed'];
  const status = validStatuses.includes(cleaned.status as InvoiceStatus) ? (cleaned.status as InvoiceStatus) : 'Pending';

  return {
    id: `INV-IMP-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    invoiceNumber: cleaned.invoiceNumber,
    vendor: cleaned.vendor,
    vesselId: cleaned.vesselId,
    shipmentId: cleaned.shipmentId || undefined,
    category,
    amountUsd: Number(cleaned.amountUsd),
    issueDate: cleaned.issueDate,
    dueDate: cleaned.dueDate,
    paidDate: status === 'Paid' ? (cleaned.paidDate || cleaned.dueDate) : null,
    status,
    history: [
      {
        timestamp: new Date().toISOString(),
        action: 'Imported via Maritime Data Hub',
        actor: 'CSV Batch Pipeline',
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function buildShipmentFromCsv(cleaned: Record<string, string>): Shipment {
  const validStatuses: ShipmentStatus[] = ['Scheduled', 'In Transit', 'At Port', 'Delayed', 'Delivered'];
  const status = validStatuses.includes(cleaned.status as ShipmentStatus) ? (cleaned.status as ShipmentStatus) : 'Scheduled';

  return {
    id: cleaned.id,
    vesselId: cleaned.vesselId,
    originPortId: cleaned.originPortId,
    destinationPortId: cleaned.destinationPortId,
    cargoType: cleaned.cargoType,
    weightMt: Number(cleaned.weightMt),
    departureDate: cleaned.departureDate,
    expectedArrival: cleaned.expectedArrival,
    actualArrival: cleaned.actualArrival || null,
    status,
    freightRevenueUsd: Number(cleaned.freightRevenueUsd) || 1650000,
    delayReason: cleaned.delayReason || undefined,
    updatedAt: new Date().toISOString(),
  };
}

export function getSampleCsvTemplate(targetEntity: ImportTargetEntity): string {
  if (targetEntity === 'vessels') {
    return [
      'id,name,type,flag,capacityDwt,buildYear,operationalStatus,maintenanceStatus,homePortId,dailyOperatingCostUsd',
      'VSL-201,MV Baltic Trader,Container Ship,Denmark,"128,500",2021,Active,Up to Date,PRT-HAM,$36200',
      'VSL-202, MT North Sea Star ,Oil Tanker,Norway,104000,2018,In Port,Due Soon,PRT-RTM,39800',
      'VSL-101,Duplicate Test Vessel,Bulk Carrier,Panama,90000,2015,Active,Up to Date,PRT-SIN,28000',
    ].join('\n');
  }
  if (targetEntity === 'invoices') {
    return [
      'invoiceNumber,vendor,vesselId,category,amountUsd,issueDate,dueDate,status',
      'INV-2026-4210,Maersk Oil Trading,VSL-101,Bunkering & Fuel,"$294,500",11/10/2026,12/10/2026,Pending',
      'INV-2026-4211,Port of Hamburg Pilotage,VSL-105,Port Dues & Pilotage,86400,2026-10-14,2026-11-13,Overdue',
      'INV-2026-4212,Invalid Vessel Vendor,VSL-999,Crew & Provisions,42000,2026-11-15,2026-12-15,Pending',
    ].join('\n');
  }
  return [
    'id,vesselId,originPortId,destinationPortId,cargoType,weightMt,departureDate,expectedArrival,status,freightRevenueUsd',
    'SHP-2026-101,VSL-104,PRT-JEA,PRT-RTM,Liquefied Natural Gas (LNG),"71,500",11/20/2026,12/06/2026,In Transit,2740000',
    'SHP-2026-102,VSL-109,PRT-PUS,PRT-SIN,Automotive Components,52000,2026-11-22,2026-12-01,Scheduled,1610000',
    'SHP-2026-103,VSL-101,PRT-BAD,PRT-RTM,General Cargo,44000,2026-11-21,2026-12-05,Scheduled,1450000',
  ].join('\n');
}

export function downloadCsvFile(fileName: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): void {
  const escape = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
