import React, { useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  Ban,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { documentAPI } from '../../services/api';
import { DocumentRecord } from '../../types';
import { formatFileSize, truncateHash } from '../../lib/crypto';
import { buildPublicVerifyUrl, downloadVerificationCertificate } from '../../lib/certificate';
import { useAuth } from '../../contexts/AuthContext';

interface MyDocumentsProps {
  documents: DocumentRecord[];
  onChanged: () => void;
  onGoNotarize: () => void;
}

const MyDocuments: React.FC<MyDocumentsProps> = ({ documents, onChanged, onGoNotarize }) => {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [revokeTarget, setRevokeTarget] = useState<DocumentRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (doc) =>
        doc.filename.toLowerCase().includes(q) ||
        doc.file_hash.toLowerCase().includes(q) ||
        (doc.notes || '').toLowerCase().includes(q) ||
        String(doc.block_index ?? '').includes(q)
    );
  }, [documents, search]);

  const handleCopy = (value: string, label: string) => {
    void navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  };

  const handleRevokeConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget || revokeReason.trim().length < 3) {
      toast.error('Please enter a revocation reason (min 3 characters)');
      return;
    }
    setRevoking(true);
    try {
      await documentAPI.revoke(revokeTarget.id, revokeReason.trim());
      toast.success('Document revoked on blockchain');
      setRevokeTarget(null);
      setRevokeReason('');
      onChanged();
    } catch (error: unknown) {
      const msg =
        axios.isAxiosError(error) && typeof error.response?.data?.detail === 'string'
          ? error.response.data.detail
          : 'Failed to revoke document';
      toast.error(msg);
    } finally {
      setRevoking(false);
    }
  };

  if (documents.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
        <FileText className="mx-auto h-10 w-10 text-slate-400 mb-3" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          No notarized documents yet
        </h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Anchor your first file&apos;s SHA-256 fingerprint to the blockchain to get a verifiable proof.
        </p>
        <button
          type="button"
          onClick={onGoNotarize}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition"
        >
          Notarize First Document
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by filename, SHA-256 hash, notes, or block #..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <span className="text-xs font-medium text-slate-500">
          Showing {filtered.length} of {documents.length} document{documents.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="space-y-3">
        {filtered.map((doc) => {
          const verifyUrl = buildPublicVerifyUrl(doc.file_hash);
          return (
            <div
              key={doc.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 transition hover:border-blue-500/40"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-semibold text-slate-900 dark:text-white truncate">
                      {doc.filename}
                    </h4>
                    {doc.is_revoked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        <ShieldAlert className="h-3 w-3" />
                        Revoked (Block #{doc.revocation_block_index})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified · Block #{doc.block_index}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>{formatFileSize(doc.file_size)}</span>
                    <span>{new Date(doc.uploaded_at).toLocaleString()}</span>
                    <span className="font-mono text-slate-600 dark:text-slate-400">
                      SHA-256: {truncateHash(doc.file_hash, 12, 10)}
                    </span>
                  </div>

                  {doc.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">Note: {doc.notes}</p>
                  )}
                  {doc.is_revoked && doc.revocation_reason && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      Revocation reason: {doc.revocation_reason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(doc.file_hash, 'SHA-256 hash')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Hash
                  </button>
                  <a
                    href={verifyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Verify Link
                  </a>
                  <button
                    type="button"
                    onClick={() => downloadVerificationCertificate(doc, user?.username)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600/10 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-600/20"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Certificate
                  </button>
                  {!doc.is_revoked && (
                    <button
                      type="button"
                      onClick={() => {
                        setRevokeTarget(doc);
                        setRevokeReason('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Revoke Modal */}
      {revokeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              Revoke Document on Chain
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Because blockchain blocks are immutable, revoking{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {revokeTarget.filename}
              </span>{' '}
              appends a permanent revocation block referencing Block #{revokeTarget.block_index}.
            </p>
            <form onSubmit={handleRevokeConfirm} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Revocation Reason
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={500}
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  placeholder="e.g., Superseded by v2 contract, issued in error"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={revoking}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {revoking ? 'Mining Revocation...' : 'Confirm Revocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyDocuments;
