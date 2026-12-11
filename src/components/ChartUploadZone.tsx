import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Maximize2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { UploadedChart } from '../types';
import { formatFileSize, formatFormatLabel } from '../utils/fileHelpers';
import { SAMPLE_CHARTS, SampleChartSpec } from '../utils/sampleCharts';

interface ChartUploadZoneProps {
  chart: UploadedChart | null;
  isAnalyzing: boolean;
  fileError: string | null;
  onFileSelected: (file: File) => void;
  onLoadSample: (spec: SampleChartSpec) => void;
  onAnalyze: () => void;
  onClear: () => void;
  onOpenLightbox: () => void;
}

export const ChartUploadZone: React.FC<ChartUploadZoneProps> = ({
  chart,
  isAnalyzing,
  fileError,
  onFileSelected,
  onLoadSample,
  onAnalyze,
  onClear,
  onOpenLightbox,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleOpenPicker = () => {
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <section
      aria-label="Chart screenshot viewport"
      className="flex flex-col bg-white/90 dark:bg-[#111827]/85 backdrop-blur-md border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden shadow-xs"
    >
      <input
        ref={inputRef}
        type="file"
        accept=".png,.jpeg,.jpg,image/png,image/jpeg"
        onChange={handleInputChange}
        className="hidden"
        aria-label="Upload chart screenshot in PNG, JPEG, or JPG format"
      />

      {/* Viewport Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200/90 dark:border-slate-800/90">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
            Chart Screenshot
          </h2>
          {chart ? (
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
              <span className="truncate max-w-[240px]">{chart.fileName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-blue-600 dark:text-blue-400">
                {formatFormatLabel(chart.mimeType, chart.fileName)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {chart.width}×{chart.height}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatFileSize(chart.sizeBytes)}</span>
            </div>
          ) : (
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>PNG</span>
              <span aria-hidden="true">·</span>
              <span>JPEG</span>
              <span aria-hidden="true">·</span>
              <span>JPG</span>
              <span aria-hidden="true">·</span>
              <span>Max 10 MB</span>
            </div>
          )}
        </div>

        {chart && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenLightbox}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Inspect</span>
            </button>
            <button
              type="button"
              onClick={handleOpenPicker}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Replace</span>
            </button>
            <button
              type="button"
              onClick={onClear}
              disabled={isAnalyzing}
              aria-label="Clear uploaded chart"
              className="inline-flex items-center justify-center p-2 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-all duration-150 active:scale-95 disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Inline File Validation Error */}
      <AnimatePresence initial={false}>
        {fileError && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="alert"
            className="mx-6 mt-4 flex items-start gap-2.5 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{fileError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Dropzone or Chart Preview */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="flex-1 p-6 flex flex-col"
      >
        {!chart ? (
          <motion.div
            animate={isDragging ? { scale: 0.992 } : { scale: 1 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={handleOpenPicker}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOpenPicker();
              }
            }}
            className={`group flex-1 min-h-[380px] lg:min-h-[460px] flex flex-col items-center justify-center text-center px-6 py-10 rounded-xl border border-dashed transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              isDragging
                ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/35 ring-2 ring-blue-500/20'
                : 'border-slate-300 dark:border-slate-700/90 bg-slate-50/75 dark:bg-[#0B0F17]/55 hover:border-blue-400 dark:hover:border-blue-500/60 hover:bg-blue-50/30 dark:hover:bg-blue-950/15'
            }`}
          >
            <div className="w-13 h-13 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/70 dark:to-indigo-950/70 border border-blue-200/80 dark:border-blue-800/60 flex items-center justify-center mb-5 text-blue-600 dark:text-blue-400 transition-transform duration-200 group-hover:-translate-y-0.5">
              <ImagePlus className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 font-display text-balance">
              Drop a trading chart screenshot here
            </h3>
            <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Upload a clear candlestick or price chart with the price scale visible on the right axis. You can also paste directly from your clipboard.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <span className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-sm shadow-blue-600/25 rounded-lg transition-all duration-150 group-hover:shadow-md group-hover:shadow-blue-600/30 whitespace-nowrap shrink-0">
                <Upload className="w-4 h-4" />
                <span>Select PNG, JPEG, or JPG</span>
              </span>
            </div>

            <div
              className="mt-8 pt-6 border-t border-slate-200/80 dark:border-slate-800/80 w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                Or test with a sample chart screenshot
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {SAMPLE_CHARTS.map((spec) => (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => onLoadSample(spec)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white/90 dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500/60 hover:text-blue-700 dark:hover:text-blue-300 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    Load {spec.label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="flex-1 flex flex-col gap-5">
            <motion.div
              key={chart.fileName + chart.sizeBytes}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className={`relative flex-1 min-h-[340px] lg:min-h-[420px] flex items-center justify-center rounded-xl bg-[#070B12] border transition-colors overflow-hidden ${
                isDragging
                  ? 'border-blue-500 ring-2 ring-blue-500/30'
                  : isAnalyzing
                    ? 'border-blue-500/70'
                    : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <img
                src={chart.dataUrl}
                alt={`Uploaded trading chart ${chart.fileName}`}
                referrerPolicy="no-referrer"
                className={`max-h-[480px] w-full h-full object-contain select-none transition-opacity duration-200 ${
                  isAnalyzing ? 'opacity-85' : 'opacity-100'
                }`}
              />

              {/* GPU-composited Chart Scanner Effect while Analyzing */}
              <AnimatePresence>
                {isAnalyzing && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                  >
                    {/* Subtle corner reticle brackets */}
                    <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-blue-400/80 rounded-tl-xs" />
                    <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-blue-400/80 rounded-tr-xs" />
                    <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-blue-400/80 rounded-bl-xs" />
                    <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-blue-400/80 rounded-br-xs" />

                    {/* Sweeping vertical scan beam */}
                    <div className="absolute inset-x-0 top-0 h-full animate-chart-scan">
                      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_16px_rgba(56,189,248,0.85)]" />
                      <div className="h-24 w-full bg-gradient-to-b from-blue-500/18 to-transparent" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Drag Replace Overlay */}
              <AnimatePresence>
                {isDragging && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="absolute inset-0 bg-blue-950/80 backdrop-blur-xs flex items-center justify-center"
                  >
                    <p className="text-sm font-semibold text-white">
                      Release to replace chart screenshot
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Drop another PNG, JPEG, or JPG image anywhere above to replace.
              </p>
              <button
                type="button"
                onClick={onAnalyze}
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-65 shadow-sm shadow-blue-600/25 hover:shadow-md hover:shadow-blue-600/35 rounded-lg transition-all duration-150 active:scale-[0.985] whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Scanning Chart...</span>
                  </>
                ) : (
                  <span>Analyze Chart</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
