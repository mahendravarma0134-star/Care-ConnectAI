import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderHeart,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { ReportUploadCard } from '../components/reports/ReportUploadCard.jsx';
import { ReportAnalysisDashboard } from '../components/reports/ReportAnalysisDashboard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';
import {
  buildComparisonSeries,
  buildStructuredAiPrompt,
  extractLabMetrics,
  extractPatientDetails,
  formatFileSize,
  formatReportDate,
  getFileFormatLabel,
  inferReportCategory,
  loadStoredReportDetailsMap,
  removeStoredReportDetails,
  saveStoredReportDetails,
} from '../lib/medicalReportUtils.js';

export function ReportsPage() {
  const { configured, user, accessToken } = useAuth();
  const [docs, setDocs] = useState([]);
  const [detailsMap, setDetailsMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);
  const [explainingId, setExplainingId] = useState(null);
  const [aiError, setAiError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!user?.id) {
      setDetailsMap({});
      return;
    }
    setDetailsMap(loadStoredReportDetailsMap(user.id));
  }, [user?.id]);

  const loadDocs = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    const res = await apiRequest('/api/medical-documents', {}, accessToken);
    setLoading(false);

    if (!res.ok) {
      setError(res.data?.error || 'Could not load medical reports.');
      return;
    }

    const list = res.data?.documents || [];
    setDocs(list);
    setSelectedDocId((prev) => {
      if (prev && list.some((d) => d.id === prev)) return prev;
      return list[0]?.id || null;
    });
    if (list.length === 0) {
      setShowUploadPanel(true);
    }
  }, [accessToken]);

  useEffect(() => {
    if (user && accessToken) {
      void loadDocs();
    }
  }, [user, accessToken, loadDocs]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((doc) => {
      const cat = inferReportCategory(doc.title, doc.file_name, doc.mime_type);
      return (
        String(doc.title || '').toLowerCase().includes(q) ||
        String(doc.file_name || '').toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [docs, searchQuery]);

  const selectedDoc = useMemo(() => {
    if (!docs.length) return null;
    return docs.find((d) => d.id === selectedDocId) || filteredDocs[0] || docs[0];
  }, [docs, filteredDocs, selectedDocId]);

  const stats = useMemo(() => {
    let aiReadyCount = 0;
    let totalExtractedMetrics = 0;
    let abnormalReportsCount = 0;

    for (const doc of docs) {
      if (doc.ai_educational_explanation) aiReadyCount += 1;
      const metrics = detailsMap[doc.id]?.metrics || [];
      totalExtractedMetrics += metrics.length;
      if (metrics.some((m) => m.status === 'High' || m.status === 'Low')) {
        abnormalReportsCount += 1;
      }
    }

    return {
      totalReports: docs.length,
      aiReadyCount,
      totalExtractedMetrics,
      abnormalReportsCount,
    };
  }, [docs, detailsMap]);

  const comparisons = useMemo(
    () => buildComparisonSeries(docs, detailsMap, selectedDoc?.id || null),
    [docs, detailsMap, selectedDoc?.id]
  );

  const handleUploadSuccess = (doc, extractedDetails) => {
    if (user?.id) {
      saveStoredReportDetails(user.id, doc.id, extractedDetails);
      setDetailsMap((prev) => ({
        ...prev,
        [doc.id]: extractedDetails,
      }));
    }
    setDocs((prev) => [doc, ...prev]);
    setSelectedDocId(doc.id);
    setShowUploadPanel(false);
    setAiError('');
    setNotice(`"${doc.title}" uploaded cleanly to your private vault.`);
  };

  const handleUpdateExtractedText = (docId, nextText, nextNotes) => {
    const updated = {
      ...(detailsMap[docId] || {}),
      extractedText: nextText,
      userNotes: nextNotes,
      patientDetails: extractPatientDetails(nextText),
      metrics: extractLabMetrics(nextText),
    };
    setDetailsMap((prev) => ({
      ...prev,
      [docId]: updated,
    }));
    if (user?.id) {
      saveStoredReportDetails(user.id, docId, updated);
    }
  };

  const handleGenerateAiSummary = async (doc, textInput, notesInput) => {
    if (!doc?.id) return;
    setAiError('');
    setNotice('');

    const currentMetrics = extractLabMetrics(textInput || detailsMap[doc.id]?.extractedText || '');
    const promptText = buildStructuredAiPrompt({
      doc,
      extractedText: textInput || detailsMap[doc.id]?.extractedText || '',
      userNotes: notesInput ?? detailsMap[doc.id]?.userNotes ?? '',
      metrics: currentMetrics,
    });

    setExplainingId(doc.id);
    const res = await apiRequest(
      '/api/medical-documents',
      {
        method: 'PATCH',
        body: JSON.stringify({
          id: doc.id,
          reportSummaryText: promptText,
        }),
      },
      accessToken
    );
    setExplainingId(null);

    if (!res.ok) {
      setAiError(res.data?.error || 'Could not generate AI explanation right now.');
      return;
    }

    const updatedDoc = res.data?.document;
    setDocs((prev) =>
      prev.map((d) =>
        d.id === doc.id
          ? {
              ...d,
              ...(updatedDoc || {}),
              signedUrl: updatedDoc?.signedUrl || d.signedUrl,
            }
          : d
      )
    );
    setNotice(`AI educational summary updated for "${doc.title}".`);
  };

  const handleDelete = async (id) => {
    setError('');
    setNotice('');
    const res = await apiRequest(
      `/api/medical-documents?id=${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      accessToken
    );
    if (!res.ok) {
      setError(res.data?.error || 'Could not delete report.');
      return;
    }
    if (user?.id) {
      removeStoredReportDetails(user.id, id);
    }
    setDetailsMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    const remaining = docs.filter((d) => d.id !== id);
    setDocs(remaining);
    if (selectedDocId === id) {
      setSelectedDocId(remaining[0]?.id || null);
    }
    if (previewDoc?.id === id) {
      setPreviewDoc(null);
    }
    if (remaining.length === 0) {
      setShowUploadPanel(true);
    }
    setNotice('Report deleted permanently from your vault.');
  };

  const renderHeroBanner = () => (
    <section className="reports-print-hide relative overflow-hidden rounded-[2rem] glass border border-cyan-200/80 shadow-lift mb-7">
      {/* Subtle Healthcare Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-cyan-300/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-sky-300/20 blur-3xl"
      />

      <div className="relative grid lg:grid-cols-12 gap-6 items-center p-6 sm:p-8 lg:p-10">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border border-cyan-200 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-800 shadow-sm">
            <FolderHeart className="h-4 w-4 text-[#0284c7]" />
            SWASTHYA Smart Medical Vault
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-[var(--navy)] leading-[1.15]">
            Medical Reports &amp;{' '}
            <span className="bg-gradient-to-r from-[#0284c7] to-[#06b6d4] bg-clip-text text-transparent">
              AI Health Insights
            </span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed max-w-2xl">
            Organize your diagnostic PDFs and lab scans securely, review extracted laboratory values and visual trend comparisons, and generate clear educational explanations before visiting your doctor.
          </p>

          {/* Feature Highlights */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-sky-200 px-3.5 py-1.5 text-xs font-bold text-slate-700">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Private Encrypted Storage
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-sky-200 px-3.5 py-1.5 text-xs font-bold text-slate-700">
              <BarChart3 className="h-3.5 w-3.5 text-[#0284c7]" />
              Lab Charts &amp; Trend Comparison
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-sky-200 px-3.5 py-1.5 text-xs font-bold text-slate-700">
              <Sparkles className="h-3.5 w-3.5 text-cyan-600" />
              Non-Diagnostic AI Breakdown
            </span>
          </div>

          {user ? (
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowUploadPanel(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0284c7] to-[#06b6d4] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-500/25 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
              >
                <UploadCloud className="h-4 w-4" />
                Upload New Report
              </button>
              <button
                type="button"
                onClick={() => void loadDocs()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-2xl border border-sky-200 bg-white/90 px-4 py-3 text-sm font-bold text-sky-900 hover:bg-white transition-all cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 text-[#0284c7] ${loading ? 'animate-spin' : ''}`} />
                Refresh Vault
              </button>
            </div>
          ) : null}
        </div>

        {/* 3D Doctor & Patient Illustration Frame */}
        <div className="lg:col-span-5">
          <div className="relative mx-auto max-w-md overflow-hidden rounded-3xl border border-white/80 bg-gradient-to-br from-sky-100/80 via-white to-cyan-100/70 p-2 shadow-[0_20px_48px_rgba(2,132,199,0.16)]">
            <img
              src="/assets/doctor-patient-reports-3d.jpg"
              alt="3D illustration of a doctor reviewing digital medical reports with a patient"
              className="w-full h-auto rounded-2xl object-cover aspect-[4/3]"
            />
            <div className="mt-2 flex items-center justify-between px-3 py-1.5 text-[11px] font-bold text-sky-900">
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-cyan-600" />
                Structured Review &amp; History
              </span>
              <span className="rounded-full bg-cyan-500/10 border border-cyan-400/30 px-2.5 py-0.5 text-[10px] text-sky-800">
                PDF • JPG • PNG
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <div className="reports-print-page min-h-screen flex flex-col">
      <PublicHeader />

      <main className="flex-1 pt-24 pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {renderHeroBanner()}

          {!configured || !user ? (
            <div className="mx-auto max-w-2xl glass rounded-3xl p-8 sm:p-10 text-center border border-cyan-200/80 shadow-soft">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0284c7] to-[#06b6d4] text-white shadow-lg shadow-cyan-500/25">
                <Lock className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-2xl font-extrabold text-[var(--navy)]">
                Sign in to access your Medical Reports
              </h2>
              <p className="mt-2 text-sm text-[var(--muted-foreground)] max-w-md mx-auto leading-relaxed">
                Patient medical reports are encrypted and protected under your personal Supabase account with Row-Level Security so only you can view, analyze, or delete them.
              </p>

              <div className="mt-6 grid sm:grid-cols-3 gap-3 text-left">
                <div className="rounded-2xl bg-white/80 border border-sky-100 p-3.5">
                  <p className="text-xs font-extrabold text-[var(--navy)]">Drag &amp; Drop Vault</p>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Upload PDFs or lab images up to 10 MB with preview &amp; download.
                  </p>
                </div>
                <div className="rounded-2xl bg-white/80 border border-sky-100 p-3.5">
                  <p className="text-xs font-extrabold text-[var(--navy)]">AI Terminology Help</p>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Understand key findings &amp; prepare questions for your doctor.
                  </p>
                </div>
                <div className="rounded-2xl bg-white/80 border border-sky-100 p-3.5">
                  <p className="text-xs font-extrabold text-[var(--navy)]">Lab Trend Charts</p>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Compare matching test measurements across historical dates.
                  </p>
                </div>
              </div>

              <Link
                to="/login"
                className="mt-7 inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-[#0284c7] to-[#06b6d4] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-cyan-500/25 hover:brightness-105 transition-all"
              >
                Go to Login
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Medical Statistics Cards (strictly real counts) */}
              <div className="reports-print-hide grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                <div className="glass rounded-2xl p-4 sm:p-5 border border-cyan-100/90 shadow-soft">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Stored Reports
                    </span>
                    <FileText className="h-4 w-4 text-[#0284c7]" />
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--navy)]">
                    {stats.totalReports}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">In your private vault</p>
                </div>

                <div className="glass rounded-2xl p-4 sm:p-5 border border-cyan-100/90 shadow-soft">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      AI Summaries
                    </span>
                    <Sparkles className="h-4 w-4 text-cyan-600" />
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-sky-900">
                    {stats.aiReadyCount}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Educational breakdowns ready</p>
                </div>

                <div className="glass rounded-2xl p-4 sm:p-5 border border-cyan-100/90 shadow-soft">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Extracted Metrics
                    </span>
                    <BarChart3 className="h-4 w-4 text-sky-600" />
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--navy)]">
                    {stats.totalExtractedMetrics}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Parsed lab test rows</p>
                </div>

                <div className="glass rounded-2xl p-4 sm:p-5 border border-cyan-100/90 shadow-soft">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Flagged Review
                    </span>
                    <FileCheck2 className="h-4 w-4 text-amber-600" />
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--navy)]">
                    {stats.abnormalReportsCount}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Reports with High/Low flags</p>
                </div>
              </div>

              {/* Status Alerts */}
              {error ? (
                <div
                  role="alert"
                  className="reports-print-hide flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{error}</span>
                </div>
              ) : null}

              {notice ? (
                <div className="reports-print-hide flex items-center justify-between gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    {notice}
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotice('')}
                    aria-label="Dismiss message"
                    className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : null}

              {/* Upload New Report Panel (Collapsible) */}
              {showUploadPanel ? (
                <div className="reports-print-hide">
                  <ReportUploadCard
                    accessToken={accessToken}
                    onUploadSuccess={handleUploadSuccess}
                    onClose={docs.length > 0 ? () => setShowUploadPanel(false) : undefined}
                  />
                </div>
              ) : null}

              {/* Main Workspace Grid: Report History Sidebar + Detailed Analysis Dashboard */}
              <div className="grid xl:grid-cols-12 gap-6 items-start">
                {/* Report History List */}
                <aside className="reports-print-hide xl:col-span-4 space-y-4">
                  <div className="glass rounded-3xl p-5 border border-cyan-100/90 shadow-soft">
                    <div className="flex items-center justify-between gap-2 mb-3.5">
                      <div>
                        <h2 className="text-base font-extrabold text-[var(--navy)]">
                          Medical Report History
                        </h2>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          Select a report to view or analyze
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowUploadPanel((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-xl bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs font-bold text-[#0284c7] hover:bg-sky-100 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        New
                      </button>
                    </div>

                    <div className="relative mb-3.5">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by report name or type..."
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs sm:text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15"
                      />
                    </div>

                    {loading ? (
                      <div className="py-8 text-center text-sm text-[var(--muted-foreground)]">
                        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#0284c7] mb-2" />
                        Loading your saved reports...
                      </div>
                    ) : filteredDocs.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-sky-200 bg-sky-50/50 p-5 text-center text-xs text-[var(--muted-foreground)]">
                        {docs.length === 0
                          ? 'No reports uploaded yet. Upload your first PDF or diagnostic image to get started.'
                          : 'No reports match your search filter.'}
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
                        {filteredDocs.map((doc) => {
                          const isSelected = selectedDoc?.id === doc.id;
                          const format = getFileFormatLabel(doc.mime_type, doc.file_name);
                          const metricCount = detailsMap[doc.id]?.metrics?.length || 0;

                          return (
                            <div
                              key={doc.id}
                              onClick={() => {
                                setSelectedDocId(doc.id);
                                setAiError('');
                              }}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setSelectedDocId(doc.id);
                                  setAiError('');
                                }
                              }}
                              className={`group rounded-2xl border p-3.5 transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-cyan-400 bg-gradient-to-r from-sky-50 to-cyan-50/75 shadow-sm ring-2 ring-cyan-500/15'
                                  : 'border-slate-200/80 bg-white/85 hover:border-cyan-300'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[10px] font-extrabold text-sky-900">
                                      {format}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                                      <Calendar className="h-3 w-3" />
                                      {formatReportDate(doc.report_date)}
                                    </span>
                                  </div>
                                  <p className="mt-1.5 truncate text-sm font-bold text-[var(--navy)]">
                                    {doc.title}
                                  </p>
                                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                    {doc.file_name} • {formatFileSize(doc.file_size_bytes)}
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDelete(doc.id);
                                  }}
                                  aria-label={`Delete ${doc.title}`}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                {doc.ai_educational_explanation ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                    <Sparkles className="h-2.5 w-2.5" />
                                    AI Analyzed
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                    Pending AI Summary
                                  </span>
                                )}
                                {metricCount > 0 ? (
                                  <span className="rounded-full bg-cyan-50 border border-cyan-200 px-2 py-0.5 text-[10px] font-bold text-cyan-800">
                                    {metricCount} metrics
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </aside>

                {/* Active Report AI Analysis & Charts */}
                <div className="xl:col-span-8">
                  {selectedDoc ? (
                    <ReportAnalysisDashboard
                      key={selectedDoc.id}
                      doc={selectedDoc}
                      details={detailsMap[selectedDoc.id]}
                      comparisons={comparisons}
                      explaining={explainingId === selectedDoc.id}
                      aiError={aiError}
                      onUpdateText={handleUpdateExtractedText}
                      onGenerateAiSummary={handleGenerateAiSummary}
                      onViewReport={setPreviewDoc}
                      onDeleteReport={handleDelete}
                      onSelectHistoricalDoc={(docId) => setSelectedDocId(docId)}
                    />
                  ) : (
                    <div className="glass rounded-3xl p-8 sm:p-10 text-center border border-cyan-100/90 shadow-soft">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-[#0284c7]">
                        <UploadCloud className="h-7 w-7" />
                      </div>
                      <h2 className="mt-4 text-xl font-extrabold text-[var(--navy)]">
                        Upload your first medical report
                      </h2>
                      <p className="mt-2 text-sm text-[var(--muted-foreground)] max-w-md mx-auto">
                        Once uploaded, your report overview, extracted lab table, trend comparisons, and plain-language AI summary will appear right here.
                      </p>
                      {!showUploadPanel ? (
                        <button
                          type="button"
                          onClick={() => setShowUploadPanel(true)}
                          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0284c7] to-[#06b6d4] px-5 py-3 text-sm font-bold text-white shadow-md shadow-cyan-500/20 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          Upload Medical Report
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Report Document Preview Modal */}
      {previewDoc ? (
        <div
          className="reports-print-hide fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewDoc.title}`}
        >
          <div className="w-full max-w-4xl rounded-3xl bg-white shadow-2xl border border-cyan-100 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-sky-50/50">
              <div className="min-w-0">
                <p className="truncate font-extrabold text-[var(--navy)]">{previewDoc.title}</p>
                <p className="truncate text-xs text-[var(--muted-foreground)]">
                  {previewDoc.file_name} • {formatFileSize(previewDoc.file_size_bytes)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {previewDoc.signedUrl ? (
                  <>
                    <a
                      href={previewDoc.signedUrl}
                      download={previewDoc.file_name}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                    <a
                      href={previewDoc.signedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      New Tab
                    </a>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  aria-label="Close report preview"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-4 bg-slate-100 max-h-[75vh] overflow-auto">
              {previewDoc.mime_type === 'application/pdf' ? (
                <iframe
                  src={previewDoc.signedUrl}
                  title={previewDoc.title}
                  className="w-full h-[65vh] rounded-2xl bg-white"
                />
              ) : (
                <img
                  src={previewDoc.signedUrl}
                  alt={previewDoc.title}
                  className="max-h-[68vh] mx-auto rounded-2xl shadow-md"
                />
              )}
            </div>
          </div>
        </div>
      ) : null}

      <Footer />
    </div>
  );
}
