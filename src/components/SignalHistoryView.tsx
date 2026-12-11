import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Copy,
  FileJson,
  FileSpreadsheet,
  Image as ImageIcon,
  Link2,
  Search,
  Trash2,
} from 'lucide-react';
import { ChartSignal } from '../types';
import {
  exportSignalCardPng,
  exportSignalsCsv,
  exportSignalsJson,
  formatSignalPlainText,
  formatSignalTimestamp,
} from '../utils/exportSignals';
import { buildSignalShareUrl } from '../utils/shareLink';

interface SignalHistoryViewProps {
  signals: ChartSignal[];
  onSelectSignal: (signal: ChartSignal) => void;
  onDeleteSignal: (id: string) => void;
  onClearAll: () => void;
  onGoToDesk: () => void;
}

type FilterMode = 'ALL' | 'BUY' | 'SELL';

export const SignalHistoryView: React.FC<SignalHistoryViewProps> = ({
  signals,
  onSelectSignal,
  onDeleteSignal,
  onClearAll,
  onGoToDesk,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return signals.filter((item) => {
      if (filter !== 'ALL' && item.signal !== filter) return false;
      if (!q) return true;
      return (
        item.instrument.toLowerCase().includes(q) ||
        item.timeframe.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q) ||
        item.targetPrice.toLowerCase().includes(q) ||
        item.stopLoss.toLowerCase().includes(q)
      );
    });
  }, [signals, searchQuery, filter]);

  const buyCount = useMemo(() => signals.filter((s) => s.signal === 'BUY').length, [signals]);
  const sellCount = signals.length - buyCount;

  const handleCopyRow = async (entry: ChartSignal) => {
    try {
      await navigator.clipboard.writeText(formatSignalPlainText(entry));
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const handleCopyShareLink = async (entry: ChartSignal) => {
    try {
      await navigator.clipboard.writeText(buildSignalShareUrl(entry));
      setCopiedLinkId(entry.id);
      setTimeout(() => setCopiedLinkId((prev) => (prev === entry.id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  if (signals.length === 0) {
    return (
      <section className="bg-white/90 dark:bg-[#111827]/85 backdrop-blur-md border border-slate-200/90 dark:border-slate-800/90 rounded-xl px-6 py-16 text-center shadow-xs">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 font-display">
          No saved chart signals yet
        </h2>
        <p className="mt-2 max-w-md mx-auto text-sm text-slate-600 dark:text-slate-400">
          Every chart screenshot you analyze is recorded here automatically so you can filter Buy and Sell calls or export the complete log for your subscribers.
        </p>
        <button
          type="button"
          onClick={onGoToDesk}
          className="mt-6 inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-sm shadow-blue-600/25 rounded-lg transition-all duration-150 active:scale-[0.985] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          Analyze First Chart
        </button>
      </section>
    );
  }

  return (
    <section className="bg-white/90 dark:bg-[#111827]/85 backdrop-blur-md border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden shadow-xs">
      {/* Toolbar */}
      <div className="p-5 border-b border-slate-200/90 dark:border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-sm min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search instrument, price, or file..."
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-slate-50/90 dark:bg-[#0B0F17]/80 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Interactive segmented filter with spring sliding indicator */}
          <div
            role="group"
            aria-label="Filter signals by direction"
            className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-[#0B0F17]/90 border border-slate-200 dark:border-slate-800 rounded-lg"
          >
            {(
              [
                { key: 'ALL', label: `All (${signals.length})` },
                { key: 'BUY', label: `Buy (${buyCount})` },
                { key: 'SELL', label: `Sell (${sellCount})` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                    active
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="history-filter-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Batch Export Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportSignalsCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => exportSignalsJson(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          {confirmClear ? (
            <div className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="px-3 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Confirm Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear Log
            </button>
          )}
        </div>
      </div>

      {/* Table or Empty Filter State */}
      {filtered.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No signals match your current search or filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilter('ALL');
            }}
            className="mt-3 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0B0F17]/50">
                <th className="py-3 pl-6 pr-4">Chart</th>
                <th className="py-3 px-4">Signal</th>
                <th className="py-3 px-4 text-right">Target Price</th>
                <th className="py-3 px-4 text-right">Stop Loss</th>
                <th className="py-3 px-4">Analyzed</th>
                <th className="py-3 pl-4 pr-6 text-right">Export & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filtered.map((item, idx) => {
                const isBuy = item.signal === 'BUY';
                return (
                  <motion.tr
                    key={item.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.18,
                      delay: Math.min(idx * 0.025, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="hover:bg-slate-50/90 dark:hover:bg-slate-800/45 transition-colors"
                  >
                    <td className="py-3 pl-6 pr-4">
                      <button
                        type="button"
                        onClick={() => onSelectSignal(item)}
                        className="flex items-center gap-3.5 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded"
                      >
                        <div className="w-16 h-10 rounded border border-slate-200 dark:border-slate-800 bg-[#090D14] overflow-hidden shrink-0">
                          <img
                            src={item.thumbnailDataUrl}
                            alt={`Chart preview for ${item.instrument || item.fileName}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate max-w-[200px]">
                            {item.instrument || 'Uploaded Chart'}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                            {item.timeframe && (
                              <>
                                <span className="font-mono">{item.timeframe}</span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span className="truncate">{item.fileName}</span>
                          </div>
                        </div>
                      </button>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-display font-bold text-sm ${
                          isBuy
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isBuy ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : (
                          <ArrowDownRight className="w-4 h-4" />
                        )}
                        <span>{item.signal}</span>
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {item.targetPrice}
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap">
                      {item.stopLoss}
                    </td>

                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatSignalTimestamp(item.createdAt)}
                    </td>

                    <td className="py-3 pl-4 pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectSignal(item)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyShareLink(item)}
                          title="Copy public share link"
                          aria-label="Copy public share link"
                          className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-md transition-colors cursor-pointer"
                        >
                          {copiedLinkId === item.id ? (
                            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Link2 className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => exportSignalCardPng(item)}
                          title="Download PNG signal card"
                          aria-label="Download PNG signal card"
                          className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                        >
                          <ImageIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyRow(item)}
                          title="Copy signal text"
                          aria-label="Copy signal text"
                          className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSignal(item.id)}
                          title="Delete signal"
                          aria-label="Delete signal"
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
