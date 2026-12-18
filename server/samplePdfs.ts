import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { IndexedPage } from '../src/types/specTrace.ts';

export interface SamplePdfPayload {
  filename: string;
  buffer: Buffer;
  summary: string;
  pages: IndexedPage[];
}

export async function generateSampleTechnicalPdfs(): Promise<SamplePdfPayload[]> {
  const [doc1, doc2] = await Promise.all([buildDatasheetPdf(), buildTestReportPdf()]);
  return [
    {
      filename: 'X700_Buck_Regulator_Datasheet_RevA.pdf',
      buffer: doc1,
      summary:
        'Technical Datasheet (Rev A, DS-X700-A) for the X-700 6 A synchronous buck regulator covering architecture, electrical/thermal ratings, efficiency curves, and PCB layout rules.',
      pages: [
        {
          pageNumber: 1,
          title: 'General Description & Functional Block Diagram',
          rawPreview: '6 A synchronous buck converter (4.5 V to 36 V VIN), block diagram, and electrical highlights.',
          elements: [
            {
              modality: 'text',
              label: '1. General Description',
              summary: '6 A synchronous step-down DC-DC converter, 4.5-36 V input, 22 mOhm HS / 14 mOhm LS MOSFETs, UVLO.',
              keywords: ['X-700', '6 A', '4.5 V', '36 V', 'MOSFET', 'UVLO'],
            },
            {
              modality: 'figure',
              label: 'Figure 1: X-700 Functional Block Diagram',
              summary: 'Block diagram: VIN Filter & UVLO (4.5-36 V) -> 500 kHz PWM Controller -> Power Stage -> SW -> L (4.7 uH) -> VOUT; Error Amp 0.800 V Ref; OCP & Thermal Limit 8.5 A / 125 C.',
              keywords: ['block diagram', 'figure 1', '500 kHz', '4.7 uH', '8.5 A', '125 C'],
            },
            {
              modality: 'text',
              label: '2. Key Electrical Highlights',
              summary: '6.0 A continuous output, 0.8 V to 12.0 V (+/-1.0%), 500 kHz nominal FSW, 3.2 uA shutdown current.',
              keywords: ['6.0 A', '0.8 V', '12.0 V', '500 kHz', '3.2 uA'],
            },
          ],
        },
        {
          pageNumber: 2,
          title: 'Absolute Maximum Ratings & Operating Specifications',
          rawPreview: 'Table 1 electrical and thermal rating limits including VIN, VOUT, IOCP, FSW, TJ, TSD, RthJA.',
          elements: [
            {
              modality: 'table',
              label: 'Table 1: Electrical & Thermal Rating Limits',
              summary: 'VIN: 4.5-36.0 V; VOUT: 0.8-12.0 V; IOUT max: 6.0 A; IOCP trip: 8.0/8.5/9.1 A; FSW: 465/500/535 kHz; TJ max: 125 C; TSD: 145 C; RthJA: 32.0 C/W.',
              keywords: ['table 1', 'VIN', 'VOUT', 'IOUT', 'IOCP', '8.5 A', 'FSW', '500 kHz', 'TJ', '125 C', 'TSD', '145 C', 'RthJA', '32.0'],
            },
            {
              modality: 'text',
              label: 'Note on Thermal Limits (Rev A)',
              summary: 'Sustained operation above TJ = 125 C is not permitted in Rev A silicon.',
              keywords: ['thermal limits', 'TJ', '125 C', 'Rev A'],
            },
          ],
        },
        {
          pageNumber: 3,
          title: 'Typical Performance Characteristics',
          rawPreview: 'Figure 2 efficiency vs. load current curves for 12V->3.3V and 24V->5V at 500 kHz.',
          elements: [
            {
              modality: 'figure',
              label: 'Figure 2: Conversion Efficiency (%) vs. Load Current (A)',
              summary: '12V->3.3V peaks at 96.2% @ 3.5 A (93.6% @ 6.0 A); 24V->5.0V peaks at 94.8% @ 4.0 A.',
              keywords: ['figure 2', 'efficiency', '96.2%', '3.5 A', '94.8%', '4.0 A', '12V', '3.3V', '24V', '5.0V'],
            },
            {
              modality: 'text',
              label: 'Efficiency Observation',
              summary: 'At full 6.0 A load, 12V-to-3.3V achieves 93.6% efficiency (~1.35 W dissipation).',
              keywords: ['6.0 A', '93.6%', '1.35 W', 'dissipation'],
            },
          ],
        },
        {
          pageNumber: 4,
          title: 'Application Circuit & Layout Guidelines',
          rawPreview: 'External inductor (4.7 uH, >=9.5 A), input/output capacitors, and 4-layer 2 oz PCB layout rules.',
          elements: [
            {
              modality: 'text',
              label: '5.1 Inductor Selection',
              summary: 'Shielded 4.7 uH inductor rated for >= 9.5 A saturation current (~25% ripple).',
              keywords: ['inductor', '4.7 uH', '9.5 A', 'ripple'],
            },
            {
              modality: 'text',
              label: '5.2 Input & Output Capacitance',
              summary: 'Two 10 uF X7R 50 V input caps within 2 mm of VIN/PGND; two 47 uF X5R 16 V output caps (<18 mVp-p ripple).',
              keywords: ['capacitor', '10 uF', '47 uF', 'X7R', 'X5R', '18 mVp-p'],
            },
            {
              modality: 'text',
              label: '5.3 PCB Thermal Dissipation',
              summary: '4-layer 2 oz copper PCB with >= 8 thermal vias (0.3 mm drill) under DAP pad for RthJA = 32.0 C/W.',
              keywords: ['PCB', 'thermal vias', '2 oz', 'RthJA', '32.0 C/W'],
            },
          ],
        },
      ],
    },
    {
      filename: 'X700_Qualification_Test_Report_RevB.pdf',
      buffer: doc2,
      summary:
        'Qualification & Reliability Report (Rev B, QR-X700-B) covering HTOL/transient/short-circuit testing, thermal derating curve, Rev B spec deltas (TJ=150 C, IOCP=7.8 A), and scope exclusions.',
      pages: [
        {
          pageNumber: 1,
          title: 'Executive Test Summary & Chamber Matrix',
          rawPreview: '36 production-lot Rev B units tested across HTOL, load transient, and short-circuit fault suites.',
          elements: [
            {
              modality: 'text',
              label: '1. Executive Test Summary',
              summary: '36 X-700 Rev B units underwent HTOL, load-step characterization, and short-circuit testing with tighter OCP trimming.',
              keywords: ['HTOL', 'Rev B', '36 units', 'short-circuit', 'OCP'],
            },
            {
              modality: 'table',
              label: 'Table 1: Qualification Chamber Matrix',
              summary: 'QT-01 HTOL @ TA=105 C, IOUT=2.5 A: 16 units, 1,000 hrs, PASS (0 fails); QT-02 Load Transient 0.5-5.5 A: 12 units, 50k cycles, PASS (+/-68 mV); QT-03 Short-Circuit: 8 units, 500 events, PASS.',
              keywords: ['table 1', 'QT-01', 'HTOL', '105 C', '2.5 A', '16 units', '1,000 hrs', 'PASS', 'QT-02', 'QT-03'],
            },
          ],
        },
        {
          pageNumber: 2,
          title: 'Thermal Derating & Junction Rating Update',
          rawPreview: 'Figure 1 thermal derating curve (starts at 70 C, 2.5 A at 105 C) and Rev B TJ = 150 C limit.',
          elements: [
            {
              modality: 'figure',
              label: 'Figure 1: Thermal Derating Curve (Max IOUT vs. TA)',
              summary: 'Flat 6.0 A from 25 C to 70 C corner; linear derating above 70 C at -0.10 A/C down to 2.5 A at 105 C and 0 A at 115 C.',
              keywords: ['figure 1', 'thermal derating', '70 C', '6.0 A', '105 C', '2.5 A', '-0.10 A/C'],
            },
            {
              modality: 'text',
              label: 'Thermal Finding (Rev B)',
              summary: 'Rev B verified up to revised Max Operating TJ = 150 C and thermal shutdown TSD = 165 C under 200 LFM airflow.',
              keywords: ['TJ', '150 C', 'TSD', '165 C', 'derating', '70 C', 'Rev B'],
            },
          ],
        },
        {
          pageNumber: 3,
          title: 'Revision B Spec Deltas & Scope Exclusions',
          rawPreview: 'Table 2 comparing Rev A vs Rev B limits (TJ, TSD, IOCP, FSW) and Section 4 excluding TID radiation and MTBF.',
          elements: [
            {
              modality: 'table',
              label: 'Table 2: Silicon Revision B Spec Deltas vs. Rev A',
              summary: 'Max Operating TJ: 125 C (Rev A) vs 150 C (Rev B); TSD: 145 C vs 165 C; OCP Trip Typ: 8.5 A vs 7.8 A; Nominal FSW: 500 kHz unchanged.',
              keywords: ['table 2', 'Rev A', 'Rev B', '125 C', '150 C', '145 C', '165 C', '8.5 A', '7.8 A', '500 kHz'],
            },
            {
              modality: 'text',
              label: '4. Scope Exclusions',
              summary: 'Aerospace total ionizing dose (TID) radiation hardness testing and long-term MTBF acceleration modeling were outside report scope.',
              keywords: ['scope exclusions', 'TID', 'radiation', 'MTBF'],
            },
          ],
        },
      ],
    },
  ];
}

async function buildDatasheetPdf(): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdf.embedFont(StandardFonts.Courier);

  const ink = rgb(0.1, 0.13, 0.18);
  const muted = rgb(0.38, 0.44, 0.52);
  const accent = rgb(0.11, 0.31, 0.85);
  const line = rgb(0.82, 0.85, 0.9);
  const panel = rgb(0.95, 0.97, 0.99);

  // Page 1: Overview & Figure 1 Block Diagram
  const p1 = pdf.addPage([612, 792]);
  p1.drawText('TECHNICAL DATASHEET  |  REV A', { x: 52, y: 742, size: 9, font: fontBold, color: accent });
  p1.drawText('X-700 High-Efficiency Synchronous Buck Regulator', { x: 52, y: 716, size: 18, font: fontBold, color: ink });
  p1.drawText('Document ID: DS-X700-A  |  Effective Date: 2025-09-14  |  Page 1 of 4', { x: 52, y: 696, size: 9, font, color: muted });
  p1.drawLine({ start: { x: 52, y: 686 }, end: { x: 560, y: 686 }, thickness: 1, color: line });

  p1.drawText('1. General Description', { x: 52, y: 658, size: 13, font: fontBold, color: ink });
  const descLines = [
    'The X-700 is a 6 A synchronous step-down DC-DC converter engineered for industrial',
    'automation, telecom rail conditioning, and embedded compute power stages. Operating over',
    'an input bus of 4.5 V to 36 V, it integrates low-RDS(on) high-side (22 mOhm) and low-side',
    '(14 mOhm) MOSFETs with internal loop compensation and cycle-by-cycle current limiting.',
    'An external precision enable pin supports programmable undervoltage lockout (UVLO).',
  ];
  descLines.forEach((txt, idx) => {
    p1.drawText(txt, { x: 52, y: 636 - idx * 15, size: 10.5, font, color: ink });
  });

  p1.drawText('Figure 1: X-700 Functional Block Diagram', { x: 52, y: 536, size: 11, font: fontBold, color: ink });
  p1.drawRectangle({ x: 52, y: 318, width: 508, height: 204, borderColor: line, borderWidth: 1, color: panel });

  // Draw clean vector block diagram inside Figure 1
  const blocks = [
    { x: 76, y: 444, w: 105, h: 48, title: 'VIN Filter &', sub: 'UVLO (4.5-36 V)' },
    { x: 228, y: 444, w: 120, h: 48, title: 'PWM Controller', sub: '500 kHz Fixed' },
    { x: 394, y: 444, w: 138, h: 48, title: 'Power Stage', sub: 'HS 22mOhm / LS 14mOhm' },
    { x: 228, y: 348, w: 120, h: 48, title: 'Error Amp &', sub: '0.800 V Reference' },
    { x: 394, y: 348, w: 138, h: 48, title: 'OCP & Thermal', sub: 'Limit: 8.5 A / 125 C' },
  ];
  for (const b of blocks) {
    p1.drawRectangle({ x: b.x, y: b.y, width: b.w, height: b.h, color: rgb(1, 1, 1), borderColor: accent, borderWidth: 1.2 });
    p1.drawText(b.title, { x: b.x + 10, y: b.y + 28, size: 9.5, font: fontBold, color: ink });
    p1.drawText(b.sub, { x: b.x + 10, y: b.y + 13, size: 8.5, font: fontMono, color: muted });
  }
  // Connectors
  p1.drawLine({ start: { x: 181, y: 468 }, end: { x: 228, y: 468 }, thickness: 1.2, color: accent });
  p1.drawLine({ start: { x: 348, y: 468 }, end: { x: 394, y: 468 }, thickness: 1.2, color: accent });
  p1.drawLine({ start: { x: 288, y: 396 }, end: { x: 288, y: 444 }, thickness: 1.2, color: accent });
  p1.drawLine({ start: { x: 463, y: 396 }, end: { x: 463, y: 444 }, thickness: 1.2, color: accent });
  p1.drawText('SW -> L (4.7 uH) -> VOUT', { x: 394, y: 422, size: 8.5, font: fontMono, color: accent });

  p1.drawText('2. Key Electrical Highlights', { x: 52, y: 282, size: 12, font: fontBold, color: ink });
  const bullets = [
    '- Continuous Output Current: 6.0 A across full industrial ambient range',
    '- Output Voltage Adjustment Range: 0.8 V to 12.0 V (+/- 1.0% feedback accuracy)',
    '- Nominal Switching Frequency: 500 kHz (pin-selectable 300 kHz to 1.0 MHz)',
    '- Quiescent Shutdown Current: 3.2 uA typical when EN < 0.4 V',
  ];
  bullets.forEach((b, i) => p1.drawText(b, { x: 52, y: 260 - i * 16, size: 10, font, color: ink }));

  // Page 2: Table 1 Absolute Maximum Ratings & Electrical Characteristics
  const p2 = pdf.addPage([612, 792]);
  p2.drawText('X-700 TECHNICAL DATASHEET  |  REV A', { x: 52, y: 742, size: 9, font: fontBold, color: accent });
  p2.drawText('Page 2 of 4', { x: 510, y: 742, size: 9, font, color: muted });
  p2.drawText('3. Absolute Maximum Ratings & Operating Specifications', { x: 52, y: 710, size: 13, font: fontBold, color: ink });
  p2.drawText('Table 1: Electrical & Thermal Rating Limits (TA = 25 C unless otherwise noted)', { x: 52, y: 686, size: 10.5, font: fontBold, color: ink });

  const tableRows = [
    ['Parameter', 'Symbol', 'Min', 'Typ', 'Max', 'Unit'],
    ['Input Supply Voltage', 'VIN', '4.5', '24.0', '36.0', 'V'],
    ['Output Voltage Range', 'VOUT', '0.8', '3.3', '12.0', 'V'],
    ['Continuous Output Current', 'IOUT', '0.0', '-', '6.0', 'A'],
    ['Over-Current Protection Trip', 'IOCP', '8.0', '8.5', '9.1', 'A'],
    ['Nominal Switching Frequency', 'FSW', '465', '500', '535', 'kHz'],
    ['Operating Junction Temperature', 'TJ', '-40', '-', '125', 'C'],
    ['Thermal Shutdown Threshold', 'TSD', '-', '145', '-', 'C'],
    ['Junction-to-Ambient Resistance', 'RthJA', '-', '32.0', '-', 'C/W'],
  ];
  const colX = [56, 232, 294, 348, 404, 464];
  let rowY = 668;
  tableRows.forEach((row, rIdx) => {
    const h = 24;
    p2.drawRectangle({
      x: 52,
      y: rowY - h,
      width: 508,
      height: h,
      color: rIdx === 0 ? panel : rgb(1, 1, 1),
      borderColor: line,
      borderWidth: 0.8,
    });
    row.forEach((cell, cIdx) => {
      p2.drawText(cell, {
        x: colX[cIdx],
        y: rowY - 16,
        size: 9.5,
        font: rIdx === 0 ? fontBold : cIdx >= 2 ? fontMono : font,
        color: ink,
      });
    });
    rowY -= h;
  });

  p2.drawText('Note on Thermal Limits (Rev A): Sustained operation above TJ = 125 C is not permitted in Rev A', {
    x: 52,
    y: rowY - 22,
    size: 9.5,
    font,
    color: muted,
  });
  p2.drawText('silicon. See Section 5 for PCB copper area requirements to maintain RthJA <= 32.0 C/W.', {
    x: 52,
    y: rowY - 36,
    size: 9.5,
    font,
    color: muted,
  });

  // Page 3: Figure 2 Efficiency Plot
  const p3 = pdf.addPage([612, 792]);
  p3.drawText('X-700 TECHNICAL DATASHEET  |  REV A', { x: 52, y: 742, size: 9, font: fontBold, color: accent });
  p3.drawText('Page 3 of 4', { x: 510, y: 742, size: 9, font, color: muted });
  p3.drawText('4. Typical Performance Characteristics', { x: 52, y: 710, size: 13, font: fontBold, color: ink });
  p3.drawText('Figure 2: Conversion Efficiency (%) vs. Load Current (A) at FSW = 500 kHz', { x: 52, y: 686, size: 10.5, font: fontBold, color: ink });

  // Plot frame
  const px = 96;
  const py = 400;
  const pw = 430;
  const ph = 250;
  p3.drawRectangle({ x: px, y: py, width: pw, height: ph, color: panel, borderColor: line, borderWidth: 1 });
  // Gridlines Y: 80% to 100%
  for (let i = 0; i <= 4; i++) {
    const gy = py + (ph * i) / 4;
    p3.drawLine({ start: { x: px, y: gy }, end: { x: px + pw, y: gy }, thickness: 0.6, color: line });
    p3.drawText(`${80 + i * 5}%`, { x: px - 34, y: gy - 3, size: 8.5, font: fontMono, color: muted });
  }
  // Gridlines X: 0A to 6A
  for (let i = 0; i <= 6; i++) {
    const gx = px + (pw * i) / 6;
    p3.drawLine({ start: { x: gx, y: py }, end: { x: gx, y: py + ph }, thickness: 0.6, color: line });
    p3.drawText(`${i}.0A`, { x: gx - 10, y: py - 15, size: 8.5, font: fontMono, color: muted });
  }
  // Curve 1: VIN=12V -> VOUT=3.3V (Peak 96.2% at 3.5A)
  const curve1Pts = [
    [0.5, 89.0],
    [1.0, 93.2],
    [2.0, 95.4],
    [3.5, 96.2],
    [5.0, 94.9],
    [6.0, 93.6],
  ];
  for (let i = 0; i < curve1Pts.length - 1; i++) {
    const [x1, y1] = curve1Pts[i];
    const [x2, y2] = curve1Pts[i + 1];
    p3.drawLine({
      start: { x: px + (x1 / 6) * pw, y: py + ((y1 - 80) / 20) * ph },
      end: { x: px + (x2 / 6) * pw, y: py + ((y2 - 80) / 20) * ph },
      thickness: 2,
      color: accent,
    });
  }
  // Curve 2: VIN=24V -> VOUT=5.0V (Peak 94.8% at 4.0A)
  const curve2Pts = [
    [0.5, 86.4],
    [1.0, 90.8],
    [2.0, 93.5],
    [4.0, 94.8],
    [5.0, 94.0],
    [6.0, 92.8],
  ];
  const amber = rgb(0.76, 0.35, 0.04);
  for (let i = 0; i < curve2Pts.length - 1; i++) {
    const [x1, y1] = curve2Pts[i];
    const [x2, y2] = curve2Pts[i + 1];
    p3.drawLine({
      start: { x: px + (x1 / 6) * pw, y: py + ((y1 - 80) / 20) * ph },
      end: { x: px + (x2 / 6) * pw, y: py + ((y2 - 80) / 20) * ph },
      thickness: 2,
      color: amber,
    });
  }
  // Legend inside plot
  p3.drawLine({ start: { x: 340, y: 625 }, end: { x: 365, y: 625 }, thickness: 2, color: accent });
  p3.drawText('VIN=12V, VOUT=3.3V (Peak 96.2% @ 3.5A)', { x: 370, y: 622, size: 8, font: fontMono, color: ink });
  p3.drawLine({ start: { x: 340, y: 608 }, end: { x: 365, y: 608 }, thickness: 2, color: amber });
  p3.drawText('VIN=24V, VOUT=5.0V (Peak 94.8% @ 4.0A)', { x: 370, y: 605, size: 8, font: fontMono, color: ink });

  p3.drawText('Observation: At full 6.0 A continuous load, 12 V-to-3.3 V conversion achieves 93.6% efficiency,', {
    x: 52,
    y: 355,
    size: 10,
    font,
    color: ink,
  });
  p3.drawText('dissipating approximately 1.35 W across the internal MOSFETs and inductor ESR.', {
    x: 52,
    y: 339,
    size: 10,
    font,
    color: ink,
  });

  // Page 4: Application & External Components
  const p4 = pdf.addPage([612, 792]);
  p4.drawText('X-700 TECHNICAL DATASHEET  |  REV A', { x: 52, y: 742, size: 9, font: fontBold, color: accent });
  p4.drawText('Page 4 of 4', { x: 510, y: 742, size: 9, font, color: muted });
  p4.drawText('5. Application Circuit & Layout Guidelines', { x: 52, y: 710, size: 13, font: fontBold, color: ink });
  const appLines = [
    '5.1 Inductor Selection: For 3.3 V or 5.0 V outputs at 500 kHz, a shielded 4.7 uH inductor',
    'rated for >= 9.5 A saturation current is recommended to keep ripple current near 25%.',
    '',
    '5.2 Input & Output Capacitance: Place two 10 uF X7R 50 V ceramic capacitors within 2 mm',
    'of the VIN and PGND pins. Use two 47 uF X5R 16 V ceramic capacitors on VOUT to limit',
    'output voltage ripple below 18 mVp-p at 6.0 A load.',
    '',
    '5.3 PCB Thermal Dissipation: A 4-layer 2 oz copper PCB with at least 8 thermal vias (0.3 mm',
    'drill) under the exposed DAP pad is required to achieve RthJA = 32.0 C/W.',
  ];
  appLines.forEach((txt, idx) => p4.drawText(txt, { x: 52, y: 676 - idx * 18, size: 10.5, font, color: ink }));

  const bytes = await pdf.save();
  return Buffer.from(bytes);
}

async function buildTestReportPdf(): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdf.embedFont(StandardFonts.Courier);

  const ink = rgb(0.1, 0.13, 0.18);
  const muted = rgb(0.38, 0.44, 0.52);
  const accent = rgb(0.11, 0.31, 0.85);
  const crimson = rgb(0.72, 0.11, 0.11);
  const line = rgb(0.82, 0.85, 0.9);
  const panel = rgb(0.95, 0.97, 0.99);

  // Page 1: Qualification Summary & Test Matrix
  const p1 = pdf.addPage([612, 792]);
  p1.drawText('QUALIFICATION & RELIABILITY REPORT  |  REV B', { x: 52, y: 742, size: 9, font: fontBold, color: accent });
  p1.drawText('X-700 Silicon Rev B Thermal & Stress Qualification', { x: 52, y: 716, size: 18, font: fontBold, color: ink });
  p1.drawText('Document ID: QR-X700-B  |  Test Window: 2026-03-02 to 2026-03-19  |  Page 1 of 3', { x: 52, y: 696, size: 9, font, color: muted });
  p1.drawLine({ start: { x: 52, y: 686 }, end: { x: 560, y: 686 }, thickness: 1, color: line });

  p1.drawText('1. Executive Test Summary', { x: 52, y: 658, size: 13, font: fontBold, color: ink });
  const sumLines = [
    'Thirty-six production-lot X-700 Rev B units underwent high-temperature operating life',
    '(HTOL), thermal chamber load-step characterization, and short-circuit fault testing.',
    'Rev B incorporates updated gate-drive clamping and tighter over-current trip trimming',
    'compared to the Rev A datasheet baseline.',
  ];
  sumLines.forEach((t, i) => p1.drawText(t, { x: 52, y: 636 - i * 15, size: 10.5, font, color: ink }));

  p1.drawText('Table 1: Qualification Chamber Matrix', { x: 52, y: 548, size: 10.5, font: fontBold, color: ink });
  const rows = [
    ['Test ID', 'Stress Condition', 'Sample Size', 'Duration', 'Outcome'],
    ['QT-01', 'HTOL @ TA = 105 C, IOUT = 2.5 A', '16 units', '1,000 hrs', 'PASS (0 fails)'],
    ['QT-02', 'Load Transient (0.5 A <-> 5.5 A)', '12 units', '50k cycles', 'PASS (+/- 68 mV)'],
    ['QT-03', 'Hard Short-Circuit VOUT to GND', '8 units', '500 events', 'PASS (Hiccup)'],
  ];
  const colX = [56, 118, 310, 392, 466];
  let y = 530;
  rows.forEach((row, idx) => {
    const h = 24;
    p1.drawRectangle({ x: 52, y: y - h, width: 508, height: h, color: idx === 0 ? panel : rgb(1, 1, 1), borderColor: line, borderWidth: 0.8 });
    row.forEach((c, ci) => {
      p1.drawText(c, { x: colX[ci], y: y - 16, size: 9, font: idx === 0 ? fontBold : ci >= 2 ? fontMono : font, color: ink });
    });
    y -= h;
  });

  // Page 2: Figure 1 Thermal Derating Curve + 150C Junction Limit
  const p2 = pdf.addPage([612, 792]);
  p2.drawText('X-700 QUALIFICATION REPORT  |  REV B', { x: 52, y: 742, size: 9, font: fontBold, color: accent });
  p2.drawText('Page 2 of 3', { x: 510, y: 742, size: 9, font, color: muted });
  p2.drawText('2. Thermal Derating & Junction Rating Update', { x: 52, y: 710, size: 13, font: fontBold, color: ink });
  p2.drawText('Figure 1: Maximum Continuous Output Current (A) vs. Ambient Temperature (C)', { x: 52, y: 686, size: 10.5, font: fontBold, color: ink });

  const px = 96;
  const py = 415;
  const pw = 430;
  const ph = 240;
  p2.drawRectangle({ x: px, y: py, width: pw, height: ph, color: panel, borderColor: line, borderWidth: 1 });
  // Y: 0A to 7A
  for (let i = 0; i <= 7; i++) {
    const gy = py + (ph * i) / 7;
    p2.drawLine({ start: { x: px, y: gy }, end: { x: px + pw, y: gy }, thickness: 0.6, color: line });
    p2.drawText(`${i}.0A`, { x: px - 32, y: gy - 3, size: 8.5, font: fontMono, color: muted });
  }
  // X: 25C to 115C (90C span)
  const temps = [25, 40, 55, 70, 85, 100, 115];
  temps.forEach((t) => {
    const gx = px + ((t - 25) / 90) * pw;
    p2.drawLine({ start: { x: gx, y: py }, end: { x: gx, y: py + ph }, thickness: 0.6, color: line });
    p2.drawText(`${t}C`, { x: gx - 10, y: py - 15, size: 8.5, font: fontMono, color: muted });
  });
  // Derating line: flat 6.0A from 25C to 70C, linear drop to 2.5A at 105C, 0A at 115C
  const dPts = [
    [25, 6.0],
    [70, 6.0],
    [105, 2.5],
    [115, 0.0],
  ];
  for (let i = 0; i < dPts.length - 1; i++) {
    const [t1, a1] = dPts[i];
    const [t2, a2] = dPts[i + 1];
    p2.drawLine({
      start: { x: px + ((t1 - 25) / 90) * pw, y: py + (a1 / 7) * ph },
      end: { x: px + ((t2 - 25) / 90) * pw, y: py + (a2 / 7) * ph },
      thickness: 2.4,
      color: accent,
    });
  }
  p2.drawText('Corner: 70 C @ 6.0 A', { x: px + ((70 - 25) / 90) * pw - 20, y: py + (6.0 / 7) * ph + 10, size: 8.5, font: fontMono, color: accent });
  p2.drawText('105 C @ 2.5 A', { x: px + ((105 - 25) / 90) * pw - 42, y: py + (2.5 / 7) * ph + 10, size: 8.5, font: fontMono, color: crimson });

  const thermText = [
    'Thermal Finding: Rev B qualification verified stable operation up to a revised Maximum',
    'Operating Junction Temperature (TJ) of 150 C (with thermal shutdown raised to 165 C),',
    'extending the high-ambient capability under 200 LFM airflow. Note that no derating is',
    'required below TA = 70 C; linear current derating applies above 70 C at -0.10 A/C.',
  ];
  thermText.forEach((t, i) => p2.drawText(t, { x: 52, y: 368 - i * 16, size: 10, font, color: ink }));

  // Page 3: Table 2 Rev A vs Rev B Deltas & Scope Boundaries
  const p3 = pdf.addPage([612, 792]);
  p3.drawText('X-700 QUALIFICATION REPORT  |  REV B', { x: 52, y: 742, size: 9, font: fontBold, color: accent });
  p3.drawText('Page 3 of 3', { x: 510, y: 742, size: 9, font, color: muted });
  p3.drawText('3. Revision B Parameter Changes & Test Scope', { x: 52, y: 710, size: 13, font: fontBold, color: ink });
  p3.drawText('Table 2: Silicon Revision B Spec Deltas vs. Rev A Datasheet', { x: 52, y: 686, size: 10.5, font: fontBold, color: ink });

  const deltaRows = [
    ['Parameter', 'Rev A Value', 'Rev B Qualified', 'Engineering Note'],
    ['Max Operating TJ', '125 C', '150 C', 'Updated bond-wire & mold compound'],
    ['Thermal Shutdown (TSD)', '145 C', '165 C', 'Tracks higher TJ rating'],
    ['OCP Trip Threshold (Typ)', '8.5 A', '7.8 A', 'Tightened to protect 9.5 A inductors'],
    ['Nominal FSW', '500 kHz', '500 kHz', 'Unchanged across revisions'],
  ];
  const dColX = [56, 200, 286, 376];
  let dy = 668;
  deltaRows.forEach((row, idx) => {
    const h = 24;
    p3.drawRectangle({ x: 52, y: dy - h, width: 508, height: h, color: idx === 0 ? panel : rgb(1, 1, 1), borderColor: line, borderWidth: 0.8 });
    row.forEach((c, ci) => {
      p3.drawText(c, { x: dColX[ci], y: dy - 16, size: 8.8, font: idx === 0 ? fontBold : ci === 1 || ci === 2 ? fontMono : font, color: ink });
    });
    dy -= h;
  });

  p3.drawText('4. Scope Exclusions', { x: 52, y: 510, size: 12, font: fontBold, color: ink });
  const excl = [
    'This qualification suite covers commercial/industrial thermal, transient, and fault',
    'margins only. Aerospace total ionizing dose (TID) radiation hardness testing and',
    'long-term MTBF acceleration modeling were outside the scope of this report.',
  ];
  excl.forEach((t, i) => p3.drawText(t, { x: 52, y: 486 - i * 16, size: 10, font, color: ink }));

  const bytes = await pdf.save();
  return Buffer.from(bytes);
}
