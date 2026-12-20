import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Link2,
  Lock,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { documentAPI } from '../../services/api';
import { formatFileSize, hashFileSHA256 } from '../../lib/crypto';
import { buildPublicVerifyUrl, downloadVerificationCertificate } from '../../lib/certificate';
import { DocumentRecord } from '../../types';
import { useAuth } from '../../contexts/AuthContext';

interface UploadDocumentProps {
  onUploadSuccess?: () => void;
}

const NewUploadDocument: React.FC<UploadDocumentProps> = ({ onUploadSuccess }) => {
  const { user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [localHash, setLocalHash] = useState<string>('');
  const [hashing, setHashing] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<DocumentRecord | null>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    const picked = acceptedFiles[0];
    setFile(picked);
    setResult(null);
    setLocalHash('');
    setHashing(true);
    try {
      const digest = await hashFileSHA256(picked);
      setLocalHash(digest);
    } catch {
      toast.error('Failed to hash file in browser');
    } finally {
      setHashing(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    multiple: false,
  });

  const handleNotarize = async () => {
    if (!file || !localHash) return;
    setSubmitting(true);
    try {
      const response = await documentAPI.notarize({
        filename: file.name,
        file_hash: localHash,
        file_size: file.size,
        notes: notes.trim() || undefined,
      });
      setResult(response.data);
      toast.success(`Notarized in Block #${response.data.block_index}`);
      if (onUploadSuccess) onUploadSuccess();
    } catch (error: unknown) {
      const msg =
        axios.isAxiosError(error) && typeof error.response?.data?.detail === 'string'
          ? error.response.data.detail
          : 'Notarization failed';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setLocalHash('');
    setNotes('');
    setResult(null);
  };

  const copyText = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  if (result) {
    const verifyUrl = buildPublicVerifyUrl(result.file_hash);
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-500/20 pb-5 mb-6">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Anchored on Blockchain
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Mined into Block #{result.block_index} with Proof-of-Work
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Document
              </div>
              <div className="font-semibold text-slate-900 dark:text-white truncate">
                {result.filename}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">{formatFileSize(result.file_size)}</div>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Block &amp; Timestamp
              </div>
              <div className="font-semibold text-slate-900 dark:text-white">
                Block #{result.block_index}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {new Date(result.uploaded_at).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="space-y-3 mb-6">
            <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  SHA-256 Document Fingerprint
                </span>
                <button
                  type="button"
                  onClick={() => copyText(result.file_hash, 'SHA-256 hash')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
              <p className="font-mono text-xs text-slate-800 dark:text-slate-200 break-all">
                {result.file_hash}
              </p>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Block Hash
                </span>
                {result.block_hash && (
                  <button
                    type="button"
                    onClick={() => copyText(result.block_hash || '', 'Block hash')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                )}
              </div>
              <p className="font-mono text-xs text-slate-800 dark:text-slate-200 break-all">
                {result.block_hash}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => downloadVerificationCertificate(result, user?.username)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition"
            >
              <Download className="h-4 w-4" />
              Download Certificate
            </button>
            <button
              type="button"
              onClick={() => copyText(verifyUrl, 'Public verify link')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <Link2 className="h-4 w-4" />
              Copy Public Verify Link
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
            >
              Notarize Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Zero-Knowledge Privacy Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
        <Lock className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div className="text-sm text-slate-700 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-white">
            Zero-Knowledge Browser Hashing:
          </span>{' '}
          Your file is hashed locally via Web Crypto SHA-256 and never leaves your device. Only the
          64-character fingerprint and metadata are anchored on-chain.
        </div>
      </div>

      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
          isDragActive
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 hover:border-blue-500/60'
        }`}
      >
        <input {...getInputProps()} />
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
          <UploadCloud className="h-7 w-7" />
        </div>
        <p className="text-base font-semibold text-slate-900 dark:text-white">
          {isDragActive ? 'Drop your file to compute SHA-256...' : 'Drag & drop any file, or click to browse'}
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          PDF, DOCX, images, archives, code — any file size supported locally
        </p>
      </div>

      {/* Selected File Preview */}
      {file && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-white truncate">{file.name}</p>
                <p className="text-xs text-slate-500">{formatFileSize(file.size)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-medium text-slate-500 hover:text-red-500"
            >
              Remove
            </button>
          </div>

          <div className="rounded-xl bg-slate-100 dark:bg-slate-950 p-3.5 border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Local SHA-256 Fingerprint
            </div>
            {hashing ? (
              <p className="text-xs text-blue-500 animate-pulse">Computing SHA-256 in browser...</p>
            ) : (
              <p className="font-mono text-xs text-slate-800 dark:text-slate-200 break-all">
                {localHash}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Optional Notes / Description
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              placeholder="e.g., Signed NDA v2, University Degree Certificate, Audit Report"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <button
            type="button"
            disabled={hashing || submitting || !localHash}
            onClick={handleNotarize}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {submitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Mining Proof-of-Work Block...
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Anchor Fingerprint to Blockchain
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};

export default NewUploadDocument;