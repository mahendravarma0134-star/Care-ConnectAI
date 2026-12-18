import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  HelpCircle,
  Loader2,
  Printer,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  formatFileSize,
  formatReportDate,
  getFileFormatLabel,
  inferReportCategory,
  parseAiSections,
} from '../../lib/medicalReportUtils.js';
import { ReportMetricsChart } from './ReportMetricsChart.jsx';

function StatusBadge({ status }) {
  const styles = {
    Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    High: 'bg-rose-50 text-rose-700 border-rose-200',
    Low: 'bg-amber-50 text-amber-700 border-amber-200',
    Review: 'bg-sky-50 text-sky-700 border-sky-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
        styles[status] || styles.Review
      }`}
    >
      {status}
    </span>
  );
}

export function ReportAnalysisDashboard({
  doc,
  details,
  comparisons = [],
  explaining = false,
  aiError = '',
  onUpdateText,
  onGenerateAiSummary,
  onViewReport,
  onDeleteReport,
  onSelectHistoricalDoc,
}) {
  const [showTextEditor, setShowTextEditor] = useState(
    !doc.ai_educational_explanation || (details?.metrics?.length || 0) === 0
  );
  const [userNotes, setUserNotes] = useState(details?.userNotes || '');
  const [reportText, setReportText] = useState(details?.extractedText || '');

  const formatLabel = getFileFormatLabel(doc.mime_type, doc.file_name);
  const reportCategory = inferReportCategory(
    doc.title,
    doc.file_name,
    doc.mime_type,
    reportText
  );
  const metrics = useMemo(() => details?.metrics || [], [details?.metrics]);
  const patientDetails = details?.patientDetails || null;
  const parsedAi = useMemo(
    () => parseAiSections(doc.ai_educational_explanation || ''),
    [doc.ai_educational_explanation]
  );

  const abnormalMetrics = useMemo(
    () => metrics.filter((m) => m.status === 'High' || m.status === 'Low'),
    [metrics]
  );

  const handleTextChange = (nextText) => {
    setReportText(nextText);
    onUpdateText?.(doc.id, nextText, userNotes);
  };

  const handleNotesChange = (nextNotes) => {
    setUserNotes(nextNotes);
    onUpdateText?.(doc.id, reportText, nextNotes);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleAnalyzeClick = () => {
    onGenerateAiSummary?.(doc, reportText, userNotes);
  };

  return (
    <div className="space-y-5">
      {/* Top Action Toolbar & Document Identity */}
      <div className="glass rounded-3xl p-5 sm:p-6 border border-cyan-200/80 shadow-soft">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-sky-100 to-cyan-100 border border-cyan-200 px-3 py-0.5 text-xs font-extrabold text-sky-900">
                <FileText className="h-3.5 w-3.5 text-cyan-700" />
                {formatLabel}
              </span>
              <span className="rounded-full bg-white border border-slate-200 px-3 py-0.5 text-xs font-semibold text-slate-600">
                {reportCategory}
              </span>
              {doc.ai_educational_explanation ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  AI Summary Ready
                </span>
              ) : null}
            </div>
            <h2 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-[var(--navy)] break-words">
              {doc.title}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[var(--muted-foreground)]">
              Original file: <span className="font-semibold text-slate-700">{doc.file_name}</span> ({formatFileSize(doc.file_size_bytes)})
            </p>
          </div>

          <div className="reports-print-hide flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onViewReport?.(doc)}
              disabled={!doc.signedUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-bold text-sky-800 hover:bg-sky-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-all"
            >
              <Eye className="h-3.5 w-3.5 text-[#0284c7]" />
              View Report
            </button>

            {doc.signedUrl ? (
              <a
                href={doc.signedUrl}
                download={doc.file_name}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all"
              >
                <Download className="h-3.5 w-3.5 text-cyan-600" />
                Download
              </a>
            ) : null}

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer transition-all"
            >
              <Printer className="h-3.5 w-3.5 text-slate-600" />
              Print
            </button>

            <button
              type="button"
              onClick={() => onDeleteReport?.(doc.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer transition-all"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>

            <button
              type="button"
              onClick={handleAnalyzeClick}
              disabled={explaining}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#06b6d4] px-4 py-2 text-xs font-bold text-white shadow-md shadow-cyan-500/25 hover:brightness-105 disabled:opacity-60 cursor-pointer transition-all"
            >
              {explaining ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  {doc.ai_educational_explanation ? 'Refresh AI Summary' : 'AI Generate Summary'}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Report Text Input / Context Strip for AI & Charts */}
        <div className="reports-print-hide mt-5 rounded-2xl border border-sky-100 bg-sky-50/55 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
                Extracted Report Text & Patient Question
              </p>
              <p className="text-[11px] text-slate-600">
                {metrics.length > 0
                  ? `${metrics.length} lab metric${metrics.length > 1 ? 's' : ''} extracted from report text. Edit or paste values below to update charts or run AI analysis.`
                  : 'Paste lab rows or key lines from this report (especially for image scans) to extract test tables, charts, and AI explanations.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTextEditor((prev) => !prev)}
              className="rounded-lg border border-sky-200 bg-white px-3 py-1 text-xs font-bold text-sky-700 hover:bg-sky-50 cursor-pointer"
            >
              {showTextEditor ? 'Hide Text Panel' : 'Edit Extracted Text'}
            </button>
          </div>

          {showTextEditor ? (
            <div className="mt-3 space-y-2.5">
              <textarea
                rows={4}
                value={reportText}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder="Example: Hemoglobin: 13.8 g/dL (13.0 - 17.0)&#10;Fasting Glucose: 112 mg/dL (70 - 99)&#10;HDL Cholesterol: 48 mg/dL (> 40)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[var(--ink)] outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15"
              />
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  value={userNotes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  placeholder="Optional question for AI (e.g., What does slightly elevated LDL mean?)"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm text-[var(--ink)] outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15"
                />
                <button
                  type="button"
                  onClick={handleAnalyzeClick}
                  disabled={explaining}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0284c7] px-4 py-2 text-xs font-bold text-white hover:bg-[#0369a1] disabled:opacity-60 cursor-pointer shrink-0"
                >
                  <Bot className="h-3.5 w-3.5" />
                  {explaining ? 'Generating...' : 'AI Generate Summary'}
                </button>
              </div>
            </div>
          ) : null}

          {aiError ? (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{aiError}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* SECTION A: Report Overview */}
      <section className="glass rounded-3xl p-5 sm:p-6 border border-cyan-100/90 shadow-soft">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-[#0284c7]">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-700">
              Section A
            </p>
            <h3 className="text-base font-extrabold text-[var(--navy)]">Report Overview</h3>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Report Name
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--navy)] break-words">
              {doc.title}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Report Type
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--navy)]">{reportCategory}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Report Date
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--navy)]">
              <Calendar className="h-3.5 w-3.5 text-cyan-600" />
              {formatReportDate(doc.report_date)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Document File
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--navy)]">
              {formatLabel} • {formatFileSize(doc.file_size_bytes)}
            </p>
          </div>
        </div>

        {/* Conditional Patient Details - rendered ONLY when present in uploaded text */}
        {patientDetails ? (
          <div className="mt-3.5 rounded-2xl border border-cyan-200/80 bg-cyan-50/50 p-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900">
              <UserCheck className="h-4 w-4 text-cyan-700" />
              Patient Details Detected in Uploaded Report
            </p>
            <div className="mt-2 grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {patientDetails.name ? (
                <div>
                  <span className="text-slate-500">Patient:</span>{' '}
                  <strong className="text-[var(--navy)]">{patientDetails.name}</strong>
                </div>
              ) : null}
              {patientDetails.ageSex ? (
                <div>
                  <span className="text-slate-500">Age / Sex:</span>{' '}
                  <strong className="text-[var(--navy)]">{patientDetails.ageSex}</strong>
                </div>
              ) : null}
              {patientDetails.patientId ? (
                <div>
                  <span className="text-slate-500">Reference ID:</span>{' '}
                  <strong className="text-[var(--navy)]">{patientDetails.patientId}</strong>
                </div>
              ) : null}
              {patientDetails.clinician ? (
                <div>
                  <span className="text-slate-500">Clinician:</span>{' '}
                  <strong className="text-[var(--navy)]">{patientDetails.clinician}</strong>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-[11px] text-slate-500">
            Patient details are displayed only when explicitly found inside extracted report text (never assumed).
          </p>
        )}
      </section>

      {/* SECTION B: AI Summary */}
      <section className="glass rounded-3xl p-5 sm:p-6 border border-cyan-100/90 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0284c7] to-[#06b6d4] text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-700">
                Section B
              </p>
              <h3 className="text-base font-extrabold text-[var(--navy)]">
                AI Educational Summary
              </h3>
            </div>
          </div>

          <span className="rounded-full bg-sky-50 border border-sky-200 px-3 py-0.5 text-[11px] font-semibold text-sky-800">
            Educational Interpretation (Not a Diagnosis)
          </span>
        </div>

        {!parsedAi ? (
          <div className="rounded-2xl border border-dashed border-cyan-200 bg-gradient-to-br from-sky-50/70 to-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[var(--navy)]">
                Ready for plain-language AI breakdown
              </p>
              <p className="mt-1 text-xs text-slate-600 max-w-xl">
                Click &ldquo;AI Generate Summary&rdquo; to summarize important findings, explain complex terms, and prepare questions for your clinician visit.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAnalyzeClick}
              disabled={explaining}
              className="reports-print-hide inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#06b6d4] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-cyan-500/20 hover:brightness-105 cursor-pointer shrink-0"
            >
              {explaining ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  AI Generate Summary
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-sky-50/80 via-white to-cyan-50/60 border border-cyan-200/80 p-4 sm:p-5 text-sm leading-relaxed text-[var(--ink)] whitespace-pre-wrap">
              {parsedAi.summaryText}
            </div>

            {abnormalMetrics.length > 0 ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-4">
                <p className="text-xs font-extrabold uppercase tracking-wide text-amber-900">
                  Values Outside Report Reference Range ({abnormalMetrics.length})
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {abnormalMetrics.map((m) => (
                    <span
                      key={m.key}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white border border-amber-200 px-3 py-1 text-xs font-bold text-slate-800"
                    >
                      <span>{m.name}:</span>
                      <span className={m.status === 'High' ? 'text-rose-700' : 'text-amber-700'}>
                        {m.displayValue} {m.unit !== '-' ? m.unit : ''} ({m.status})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {parsedAi.findings.length > 0 ? (
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500 mb-2">
                  Important Observations & Key Medical Information
                </p>
                <ul className="space-y-1.5">
                  {parsedAi.findings.map((item, idx) => (
                    <li
                      key={`${idx}-${item.slice(0, 20)}`}
                      className="flex items-start gap-2 rounded-xl bg-white/85 border border-slate-200/75 px-3.5 py-2 text-xs sm:text-sm text-[var(--ink)]"
                    >
                      <FileCheck2 className="h-4 w-4 text-cyan-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* SECTION C: Laboratory Test Results Table + Charts */}
      <section className="glass rounded-3xl p-5 sm:p-6 border border-cyan-100/90 shadow-soft space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-700">
                Section C
              </p>
              <h3 className="text-base font-extrabold text-[var(--navy)]">
                Extracted Test Results
              </h3>
            </div>
          </div>

          <span className="text-xs font-semibold text-slate-500">
            Extracted directly from uploaded report text
          </span>
        </div>

        {metrics.length > 0 ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white">
            <table className="min-w-full text-left text-xs sm:text-sm">
              <thead className="bg-sky-50/90 text-[11px] uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-extrabold">Test Name</th>
                  <th className="px-4 py-3 font-extrabold">Observed Value</th>
                  <th className="px-4 py-3 font-extrabold">Reference Range</th>
                  <th className="px-4 py-3 font-extrabold">Unit</th>
                  <th className="px-4 py-3 font-extrabold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.map((metric) => (
                  <tr key={metric.key} className="hover:bg-sky-50/35 transition-colors">
                    <td className="px-4 py-3 font-bold text-[var(--navy)]">{metric.name}</td>
                    <td className="px-4 py-3 font-extrabold text-sky-900">
                      {metric.displayValue}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{metric.referenceRange}</td>
                    <td className="px-4 py-3 text-slate-600">{metric.unit}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={metric.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/75 p-4 text-xs sm:text-sm text-slate-600">
            No structured laboratory test rows were detected in extracted text. We never fabricate test results or reference ranges — paste structured test rows above if this is a scanned lab sheet.
          </div>
        )}

        <ReportMetricsChart
          metrics={metrics}
          comparisons={comparisons}
          onSelectHistoricalDoc={onSelectHistoricalDoc}
        />
      </section>

      {/* SECTION D: AI Insights & Questions for Doctor */}
      <section className="glass rounded-3xl p-5 sm:p-6 border border-cyan-100/90 shadow-soft">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-[#0284c7]">
            <HelpCircle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-700">
              Section D
            </p>
            <h3 className="text-base font-extrabold text-[var(--navy)]">
              AI Insights & Questions for Your Doctor
            </h3>
          </div>
        </div>

        {!parsedAi ? (
          <p className="text-xs sm:text-sm text-slate-600">
            Generate an AI summary to receive plain-language definitions of medical terms, general context around flagged values, and tailored doctor-visit questions.
          </p>
        ) : (
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-sky-900 mb-2">
                Medical Terminology & Context
              </p>
              {parsedAi.terminology.length > 0 ? (
                <ul className="space-y-2 text-xs sm:text-sm text-[var(--ink)]">
                  {parsedAi.terminology.map((line, i) => (
                    <li key={`${i}-${line.slice(0, 15)}`} className="leading-relaxed">
                      • {line}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Click &ldquo;Refresh AI Summary&rdquo; to break down specific medical terms and potential meanings of any out-of-range measurements found in this report.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-cyan-200/80 bg-cyan-50/45 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-sky-900 mb-2">
                Suggested Questions for Your Doctor
              </p>
              <ul className="space-y-2 text-xs sm:text-sm text-[var(--navy)]">
                {parsedAi.questions.map((q, i) => (
                  <li key={`${i}-${q.slice(0, 15)}`} className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[10px] font-bold text-white">
                      {i + 1}
                    </span>
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* SECTION E: Recommendations & Safety Disclosure */}
      <section className="glass rounded-3xl p-5 sm:p-6 border border-cyan-200/80 shadow-soft">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-700">
              Section E
            </p>
            <h3 className="text-base font-extrabold text-[var(--navy)]">
              Recommendations & Medical Safety
            </h3>
          </div>
        </div>

        {parsedAi?.recommendations ? (
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 text-xs sm:text-sm leading-relaxed text-[var(--ink)] whitespace-pre-wrap mb-4">
            {parsedAi.recommendations}
          </div>
        ) : null}

        <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-4 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 shrink-0 text-[#0284c7] mt-0.5" />
          <div className="text-xs text-slate-700 leading-relaxed space-y-1">
            <p className="font-bold text-[var(--navy)]">
              Important Clinical Safety & Privacy Notice
            </p>
            <p>
              Care Connect AI (SWASTHYA) provides educational explanations only and does <strong>not</strong> constitute a medical diagnosis, prescription, or substitute for professional clinical judgment. Please consult a qualified doctor to interpret any report values alongside your medical history.
            </p>
            <p className="text-slate-500">
              Your uploaded file remains unaltered in private Supabase Storage; extracted numeric values are strictly separated from AI interpretations.
            </p>
          </div>
        </div>
      </section>

      {doc.signedUrl ? (
        <div className="reports-print-hide flex justify-end">
          <a
            href={doc.signedUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284c7] hover:underline"
          >
            Open full original file in new tab <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      ) : null}
    </div>
  );
}
