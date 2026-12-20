import React, { useCallback, useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileSearch,
  Hash,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { documentAPI } from '../../services/api';
import { formatFileSize, hashFileSHA256 } from '../../lib/crypto';
import { VerifyResult } from '../../types';

interface VerifyDocumentProps {
  initialHash?: string;
}

const NewVerifyDocument: React.FC<VerifyDocumentProps> = ({ initialHash }) => {
  const [mode, setMode] = useState<'file' | 'hash'>(initialHash ? 'hash' : 'file');
  const [file, setFile] = useState<File | null>(null);
  const [hashInput, setHashInput] = useState(initialHash || '');
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  const runHashVerify = useCallback(async (hashValue: string) => {
    const cleaned = hashValue.trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(cleaned)) {
      toast.error('Please enter a valid 64-character SHA-256 hex hash');
      return;
    }
    setVerifying(true);
    try {
      const response = await documentAPI.verifyByHash(cleaned);
      setResult(response.data);
      if (response.data.status === 'authentic') {
        toast.success('Document is authentic!');
      } else if (response.data.status === 'revoked') {
        toast.error('Document has been revoked by its issuer');
      } else {
        toast.error('No matching record found on chain');
      }
    } catch (error: unknown) {
      const msg =
        axios.isAxiosError(error) && typeof error.response?.data?.detail === 'string'
          ? error.response.data.detail
          : 'Verification failed';
      toast.error(msg);
    } finally {
      setVerifying(false);
    }
  }, []);

  useEffect(() => {
    if (initialHash && /^[a-fA-F0-9]{64}$/.test(initialHash.trim())) {
      setMode('hash');
      setHashInput(initialHash.trim());
      void runHashVerify(initialHash.trim());
    }
  }, [initialHash, runHashVerify]);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      const picked = acceptedFiles[0];
      setFile(picked);
      setResult(null);
      setVerifying(true);
      try {
        const digest = await hashFileSHA256(picked);
        setHashInput(digest);
        await runHashVerify(digest);
      } catch {
        toast.error('Failed to hash file locally');
        setVerifying(false);
      }
    },
    [runHashVerify]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    multiple: false,
  });

  const handleReset = () => {
    setFile(null);
    setHashInput('');
    setResult(null);
  };

  const copyHash = (val: string) => {
    void navigator.clipboard.writeText(val);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setMode('file');
            setResult(null);
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            mode === 'file'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <FileSearch className="h-4 w-4" />
          Verify by File
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('hash');
            setResult(null);
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            mode === 'hash'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Hash className="h-4 w-4" />
          Verify by SHA-256 Hash
        </button>
      </div>

      {/* File Drop Mode */}
      {mode === 'file' && (
        <div
          {...getRootProps()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
            isDragActive
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 hover:border-emerald-500/60'
          }`}
        >
          <input {...getInputProps()} />
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            {verifying
              ? 'Hashing file locally & checking blockchain...'
              : file
              ? `Checked: ${file.name} (${formatFileSize(file.size)})`
              : 'Drop a file to verify its authenticity'}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Hashed locally in your browser — even a 1-byte change produces a completely different hash
          </p>
        </div>
      )}

      {/* Hash Paste Mode */}
      {mode === 'hash' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runHashVerify(hashInput);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={hashInput}
            onChange={(e) => setHashInput(e.target.value)}
            placeholder="Paste 64-character SHA-256 hex hash..."
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 font-mono text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          <button
            type="submit"
            disabled={verifying || !hashInput.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
          >
            <Search className="h-4 w-4" />
            {verifying ? 'Checking...' : 'Verify Hash'}
          </button>
        </form>
      )}

      {/* Verification Verdict Card */}
      {result && (
        <div
          className={`rounded-2xl border p-6 ${
            result.status === 'authentic'
              ? 'border-emerald-500/40 bg-emerald-500/5'
              : result.status === 'revoked'
              ? 'border-amber-500/40 bg-amber-500/5'
              : 'border-red-500/40 bg-red-500/5'
          }`}
        >
          <div className="flex items-start gap-4 mb-5">
            {result.status === 'authentic' ? (
              <CheckCircle2 className="h-8 w-8 text-emerald-500 shrink-0" />
            ) : result.status === 'revoked' ? (
              <AlertTriangle className="h-8 w-8 text-amber-500 shrink-0" />
            ) : (
              <XCircle className="h-8 w-8 text-red-500 shrink-0" />
            )}
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {result.status === 'authentic'
                  ? 'Authentic Document Verified'
                  : result.status === 'revoked'
                  ? 'Document Revoked by Issuer'
                  : 'Unverified / Tampered Document'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">{result.message}</p>
            </div>
          </div>

          {result.status === 'revoked' && (
            <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2 font-semibold mb-1">
                <ShieldAlert className="h-4 w-4" />
                Revocation Recorded in Block #{result.revocation_block_index}
              </div>
              <p>
                <strong>Reason:</strong> {result.revocation_reason}
              </p>
              {result.revoked_at && (
                <p className="text-xs opacity-80 mt-1">
                  Revoked on {new Date(result.revoked_at).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {(result.status === 'authentic' || result.status === 'revoked') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Original Filename
                </div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white mt-0.5 truncate">
                  {result.filename}
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Issuer &amp; Block
                </div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white mt-0.5">
                  {result.uploader} · Block #{result.block_index}
                </div>
              </div>
              {result.uploaded_at && (
                <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Notarized Timestamp
                  </div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white mt-0.5">
                    {new Date(result.uploaded_at).toLocaleString()}
                  </div>
                </div>
              )}
              {result.notes && (
                <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Issuer Notes
                  </div>
                  <div className="font-medium text-sm text-slate-900 dark:text-white mt-0.5">
                    {result.notes}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5 mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Checked SHA-256 Fingerprint
              </span>
              <button
                type="button"
                onClick={() => copyHash(result.file_hash)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
            <p className="font-mono text-xs text-slate-800 dark:text-slate-200 break-all">
              {result.file_hash}
            </p>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            Verify another document
          </button>
        </div>
      )}
    </div>
  );
};

export default NewVerifyDocument;