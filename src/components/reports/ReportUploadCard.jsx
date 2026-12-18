import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  UploadCloud,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  FileSearch,
} from 'lucide-react';
import {
  extractLabMetrics,
  extractPatientDetails,
  extractTextFromReportFile,
  formatFileSize,
  getFileFormatLabel,
  uploadReportWithProgress,
  validateReportFile,
} from '../../lib/medicalReportUtils.js';

function cleanDefaultTitle(fileName = '') {
  return String(fileName || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

export function ReportUploadCard({ accessToken, onUploadSuccess, onClose }) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [title, setTitle] = useState('');
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [reportText, setReportText] = useState('');
  const [extractionInfo, setExtractionInfo] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const handleSelectFile = async (file) => {
    setError('');
    const check = validateReportFile(file);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }

    const preview = URL.createObjectURL(file);
    setSelectedFile(file);
    setLocalPreviewUrl(preview);

    if (!title.trim()) {
      setTitle(cleanDefaultTitle(file.name) || 'Medical Report');
    }

    setExtracting(true);
    setExtractionInfo(null);
    const extracted = await extractTextFromReportFile(file);
    setExtracting(false);
    setExtractionInfo(extracted);
    if (extracted.text) {
      setReportText(extracted.text);
    }
  };

  const handleClearFile = () => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    setSelectedFile(null);
    setLocalPreviewUrl('');
    setExtractionInfo(null);
    setError('');
    setProgress(0);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) {
      void handleSelectFile(dropped);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const check = validateReportFile(selectedFile);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setError('Please provide a report title (at least 2 characters).');
      return;
    }

    setUploading(true);
    setProgress(8);

    const formData = new FormData();
    formData.append('title', trimmedTitle);
    formData.append('reportDate', reportDate);
    formData.append('file', selectedFile);

    const res = await uploadReportWithProgress({
      formData,
      accessToken,
      onProgress: (pct) => setProgress(pct),
    });

    setUploading(false);

    if (!res.ok) {
      setProgress(0);
      setError(res.data?.error || 'Unable to upload report. Please verify your connection and try again.');
      return;
    }

    const doc = res.data?.document;
    const normalizedText = reportText.trim();
    const extractedDetails = {
      extractedText: normalizedText,
      userNotes: '',
      extractionStatus: extractionInfo?.status || (normalizedText ? 'manual_or_extracted' : 'none'),
      patientDetails: extractPatientDetails(normalizedText),
      metrics: extractLabMetrics(normalizedText),
    };

    handleClearFile();
    setTitle('');
    setReportText('');

    if (doc && typeof onUploadSuccess === 'function') {
      onUploadSuccess(doc, extractedDetails);
    }
  };

  const isImage = selectedFile && String(selectedFile.type || '').startsWith('image/');
  const formatLabel = selectedFile ? getFileFormatLabel(selectedFile.type, selectedFile.name) : '';

  return (
    <div className="glass rounded-3xl p-6 sm:p-7 border border-cyan-200/70 shadow-soft transition-all">
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-cyan-50 border border-cyan-200 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-700">
            <UploadCloud className="h-3.5 w-3.5 text-cyan-600" />
            Upload Medical Report
          </div>
          <h2 className="mt-2.5 text-xl font-extrabold text-[var(--navy)]">
            Add PDF or Diagnostic Image
          </h2>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Encrypted storage for PDF, JPG, PNG, and WEBP reports up to 10 MB. Your original file is never altered.
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload panel"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Drag & drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
          className={`relative rounded-2xl border-2 border-dashed p-5 sm:p-6 transition-all text-center ${
            dragActive
              ? 'border-cyan-500 bg-cyan-50/80 shadow-[0_0_24px_rgba(6,182,212,0.18)]'
              : selectedFile
                ? 'border-sky-300 bg-white/80'
                : 'border-sky-200 bg-gradient-to-br from-sky-50/70 via-white to-cyan-50/60 hover:border-cyan-400'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            id="medical-report-file-input"
            accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleSelectFile(file);
            }}
          />

          {!selectedFile ? (
            <div className="flex flex-col items-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0ea5e9] to-[#0284c7] text-white shadow-lg shadow-sky-500/25">
                <UploadCloud className="h-7 w-7" />
              </div>
              <p className="mt-3.5 text-sm font-bold text-[var(--navy)]">
                Drag and drop your medical report here
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Supports PDF lab reports, pathology scans, JPG, PNG, or WEBP (Max 10 MB)
              </p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#06b6d4] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-cyan-500/25 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
              >
                Browse Files
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4 text-left">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-sky-200 bg-sky-50">
                {isImage && localPreviewUrl ? (
                  <img
                    src={localPreviewUrl}
                    alt={selectedFile.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <FileText className="h-9 w-9 text-[#0284c7]" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                    {isImage ? <ImageIcon className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                    {formatLabel}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {formatFileSize(selectedFile.size)}
                  </span>
                  {extracting ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Reading report text...
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 truncate text-sm font-bold text-[var(--navy)]" title={selectedFile.name}>
                  {selectedFile.name}
                </p>
                {extractionInfo ? (
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {extractionInfo.message}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={handleClearFile}
                  aria-label="Remove selected file"
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Title and Date */}
        <div className="grid sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="report-title-input" className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
              Report Title
            </label>
            <input
              id="report-title-input"
              required
              minLength={2}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Complete Blood Count / Lipid Profile"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15"
            />
          </div>
          <div>
            <label htmlFor="report-date-input" className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
              Report Date
            </label>
            <input
              id="report-date-input"
              type="date"
              required
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15"
            />
          </div>
        </div>

        {/* Optional Extracted Text / Findings Box */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="report-extracted-text"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600"
            >
              <FileSearch className="h-3.5 w-3.5 text-cyan-600" />
              Report Values or Text (Optional for AI Analysis & Charts)
            </label>
            {reportText ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                {reportText.length} chars ready
              </span>
            ) : null}
          </div>
          <textarea
            id="report-extracted-text"
            rows={3}
            value={reportText}
            onChange={(e) => setReportText(e.target.value)}
            placeholder="Auto-filled from readable PDFs, or paste lab rows here (e.g. Hemoglobin: 13.8 g/dL (13.0 - 17.0))..."
            className="w-full rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 text-xs sm:text-sm text-[var(--ink)] outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15"
          />
        </div>

        {/* Upload Progress Bar */}
        {uploading ? (
          <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-3.5">
            <div className="flex items-center justify-between text-xs font-bold text-sky-900 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-600" />
                Uploading encrypted report to Care Connect Vault...
              </span>
              <span>{progress}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white border border-cyan-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0284c7] via-[#06b6d4] to-[#22d3ee] transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-slate-500">
            Stored privately under your authenticated account with Row-Level Security.
          </p>
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0284c7] to-[#06b6d4] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/25 hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Save & Prepare Report
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
