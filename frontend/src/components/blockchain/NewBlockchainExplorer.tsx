import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { blockchainAPI } from '../../services/api';
import { BlockRecord, BlockchainInfo } from '../../types';
import { sha256String, truncateHash } from '../../lib/crypto';

interface SimulatedBlock extends BlockRecord {
  simValid: boolean;
  simBrokenReason?: string;
}

function canonicalBlockPayload(block: BlockRecord): string {
  const sortKeys = (obj: unknown): unknown => {
    if (Array.isArray(obj)) return obj.map(sortKeys);
    if (obj && typeof obj === 'object') {
      return Object.keys(obj as Record<string, unknown>)
        .sort()
        .reduce<Record<string, unknown>>((acc, k) => {
          acc[k] = sortKeys((obj as Record<string, unknown>)[k]);
          return acc;
        }, {});
    }
    return obj;
  };
  return JSON.stringify(
    sortKeys({
      index: block.index,
      timestamp: block.timestamp,
      data: block.data,
      previous_hash: block.previous_hash,
      nonce: block.nonce,
    })
  );
}

const NewBlockchainExplorer: React.FC = () => {
  const [blocks, setBlocks] = useState<BlockRecord[]>([]);
  const [info, setInfo] = useState<BlockchainInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [validating, setValidating] = useState(false);
  const [expandedBlock, setExpandedBlock] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Interactive Tamper Simulator state (client-side only)
  const [tamperMode, setTamperMode] = useState(false);
  const [simBlocks, setSimBlocks] = useState<SimulatedBlock[]>([]);

  const loadBlockchain = useCallback(async (q?: string) => {
    setLoading(true);
    try {
      const [blocksRes, infoRes] = await Promise.all([
        blockchainAPI.getBlocks(50, 0, q),
        blockchainAPI.getInfo(),
      ]);
      setBlocks(blocksRes.data);
      setInfo(infoRes.data);
    } catch {
      toast.error('Failed to load blockchain');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBlockchain();
  }, [loadBlockchain]);

  const handleValidate = async () => {
    setValidating(true);
    try {
      const res = await blockchainAPI.validate();
      if (res.data.is_valid) {
        toast.success(`Chain valid across all ${res.data.total_blocks} blocks`);
      } else {
        toast.error('Blockchain integrity check failed!');
      }
      void loadBlockchain(searchQuery);
    } catch {
      toast.error('Validation request failed');
    } finally {
      setValidating(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTamperMode(false);
    void loadBlockchain(searchQuery);
  };

  const recomputeSimulation = async (ascBlocks: BlockRecord[], difficulty: number) => {
    const target = '0'.repeat(difficulty);
    const updated: SimulatedBlock[] = [];

    for (let i = 0; i < ascBlocks.length; i++) {
      const b = { ...ascBlocks[i] };
      let brokenReason: string | undefined;

      if (i > 0) {
        const prev = updated[i - 1];
        if (b.previous_hash !== prev.hash) {
          brokenReason = `Previous hash mismatch (expected ${truncateHash(prev.hash, 8, 6)})`;
        }
      }

      const expectedHash = await sha256String(canonicalBlockPayload(b));
      if (!brokenReason && b.hash !== expectedHash) {
        brokenReason = 'Stored hash does not match tampered payload';
      } else if (!brokenReason && !b.hash.startsWith(target)) {
        brokenReason = `Proof-of-Work invalid (hash does not start with "${target}")`;
      }

      // If this block was edited, cascade its recomputed hash forward so downstream blocks break visibly
      if (b.hash !== expectedHash) {
        b.hash = expectedHash;
      }

      updated.push({
        ...b,
        simValid: !brokenReason,
        simBrokenReason: brokenReason,
      });
    }
    setSimBlocks([...updated].reverse());
  };

  const enterTamperMode = () => {
    if (searchQuery.trim()) {
      setSearchQuery('');
      toast('Showing full chain for Tamper Simulator');
      void loadBlockchain();
    }
    const asc = [...blocks].sort((a, b) => a.index - b.index);
    setSimBlocks(asc.map((b) => ({ ...b, simValid: true })).reverse());
    setTamperMode(true);
  };

  const handleTamperEdit = async (blockIndex: number, newFilenameOrMsg: string) => {
    const asc = [...simBlocks]
      .sort((a, b) => a.index - b.index)
      .map((b) => {
        if (b.index !== blockIndex) return b;
        const nextData = { ...b.data };
        if ('filename' in nextData) {
          nextData.filename = newFilenameOrMsg;
        } else {
          nextData.message = newFilenameOrMsg;
        }
        return { ...b, data: nextData };
      });
    await recomputeSimulation(asc, info?.difficulty ?? 4);
  };

  const copyText = (val: string) => {
    void navigator.clipboard.writeText(val);
    toast.success('Hash copied');
  };

  const displayedBlocks: SimulatedBlock[] = tamperMode
    ? simBlocks
    : blocks.map((b) => ({ ...b, simValid: true }));

  const anyBroken = tamperMode && simBlocks.some((b) => !b.simValid);

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      {info && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Blocks
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {info.total_blocks}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              PoW Difficulty
            </div>
            <div className="mt-1 text-2xl font-bold text-purple-600 dark:text-purple-400">
              {info.difficulty} zeros
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Chain Status
            </div>
            <div
              className={`mt-1 flex items-center gap-1.5 text-lg font-bold ${
                anyBroken || !info.is_valid
                  ? 'text-red-500'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {anyBroken || !info.is_valid ? (
                <>
                  <AlertTriangle className="h-5 w-5" /> Compromised
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-5 w-5" /> Valid
                </>
              )}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Latest Hash
            </div>
            <div className="mt-2 font-mono text-xs text-slate-700 dark:text-slate-300 truncate">
              {truncateHash(info.latest_block_hash, 10, 6)}
            </div>
          </div>
        </div>
      )}

      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row gap-3 justify-between">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 max-w-lg gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search blocks by filename, hash, uploader, or index..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 transition"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={tamperMode ? () => setTamperMode(false) : enterTamperMode}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tamperMode
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
            }`}
          >
            {tamperMode ? (
              <>
                <RotateCcw className="h-4 w-4" /> Exit Simulator
              </>
            ) : (
              <>
                <FlaskConical className="h-4 w-4" /> Tamper Simulator
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleValidate}
            disabled={validating}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
          >
            <ShieldCheck className="h-4 w-4" />
            {validating ? 'Validating...' : 'Validate Chain'}
          </button>

          <button
            type="button"
            onClick={() => void loadBlockchain(searchQuery)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tamper Simulator Notice */}
      {tamperMode && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <strong>Interactive Tamper Simulator Active (Local Only):</strong> Edit any block&apos;s
          filename or message below to watch SHA-256 hashes immediately invalidate that block and
          cascade red across every subsequent block in the chain. Real database state is untouched.
        </div>
      )}

      {/* Blocks List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading blockchain ledger...</div>
      ) : displayedBlocks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
          No blocks matched your search.
        </div>
      ) : (
        <div className="space-y-3">
          {displayedBlocks.map((block) => {
            const isExpanded = expandedBlock === block.index || tamperMode;
            const blockType = String(block.data?.type || (block.index === 0 ? 'genesis' : 'document'));
            const editableValue =
              typeof block.data?.filename === 'string'
                ? block.data.filename
                : typeof block.data?.message === 'string'
                ? block.data.message
                : '';

            return (
              <div
                key={block.index}
                className={`rounded-2xl border p-4 sm:p-5 transition ${
                  !block.simValid
                    ? 'border-red-500 bg-red-500/5'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70'
                }`}
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                  onClick={() => setExpandedBlock(isExpanded ? null : block.index)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl font-mono text-sm font-bold shrink-0 ${
                        !block.simValid
                          ? 'bg-red-500 text-white'
                          : blockType === 'revocation'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-blue-600/15 text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      #{block.index}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {blockType === 'genesis'
                            ? 'Genesis Block'
                            : blockType === 'revocation'
                            ? `Revocation: ${String(block.data?.filename || '')}`
                            : String(block.data?.filename || 'Document Block')}
                        </span>
                        <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                          nonce {block.nonce}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {new Date(block.timestamp).toLocaleString()} · Hash:{' '}
                        <span className="font-mono">{truncateHash(block.hash, 12, 8)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!block.simValid ? (
                      <span className="rounded-full bg-red-500/15 px-2.5 py-1 text-xs font-semibold text-red-500">
                        Broken Link
                      </span>
                    ) : (
                      <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <Boxes className="h-3 w-3" /> Valid
                      </span>
                    )}
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {!block.simValid && block.simBrokenReason && (
                  <div className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                    {block.simBrokenReason}
                  </div>
                )}

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    {tamperMode && (
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1">
                          Tamper Test Input ({'filename' in block.data ? 'filename' : 'message'})
                        </label>
                        <input
                          type="text"
                          value={editableValue}
                          onChange={(e) => void handleTamperEdit(block.index, e.target.value)}
                          className="w-full rounded-lg border border-amber-500/40 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center justify-between mb-1 text-slate-500 font-semibold uppercase">
                          <span>Block Hash</span>
                          <button
                            type="button"
                            onClick={() => copyText(block.hash)}
                            className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                          >
                            <Copy className="h-3 w-3" /> Copy
                          </button>
                        </div>
                        <p className="font-mono break-all text-slate-800 dark:text-slate-200">
                          {block.hash}
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800">
                        <div className="mb-1 text-slate-500 font-semibold uppercase">
                          Previous Hash
                        </div>
                        <p className="font-mono break-all text-slate-800 dark:text-slate-200">
                          {block.previous_hash}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800">
                      <div className="mb-1 text-[11px] font-semibold uppercase text-slate-500">
                        Block Payload
                      </div>
                      <pre className="font-mono text-xs text-slate-800 dark:text-slate-300 overflow-x-auto">
                        {JSON.stringify(block.data, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default NewBlockchainExplorer;