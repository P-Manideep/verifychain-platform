import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Boxes,
  CheckCircle2,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../components/common/ThemeProvider';
import { blockchainAPI, documentAPI } from '../services/api';
import { DocumentRecord } from '../types';
import NewUploadDocument from '../components/documents/NewUploadDocument';
import NewVerifyDocument from '../components/documents/NewVerifyDocument';
import NewBlockchainExplorer from '../components/blockchain/NewBlockchainExplorer';
import MyDocuments from '../components/documents/MyDocuments';

type TabKey = 'overview' | 'notarize' | 'documents' | 'verify' | 'explorer';

const NewDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [totalBlocks, setTotalBlocks] = useState(0);
  const [chainValid, setChainValid] = useState(true);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [infoRes, docsRes] = await Promise.all([
        blockchainAPI.getInfo(),
        documentAPI.getMyDocuments(),
      ]);
      setTotalBlocks(infoRes.data.total_blocks);
      setChainValid(infoRes.data.is_valid);
      setDocuments(docsRes.data);
    } catch {
      // Keep previous values on transient failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const activeVerifiedCount = documents.filter((d) => d.is_verified && !d.is_revoked).length;

  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'notarize', label: 'Notarize', icon: <UploadCloud className="h-4 w-4" /> },
    {
      key: 'documents',
      label: `My Documents (${documents.length})`,
      icon: <FileText className="h-4 w-4" />,
    },
    { key: 'verify', label: 'Verify', icon: <ShieldCheck className="h-4 w-4" /> },
    { key: 'explorer', label: 'Explorer', icon: <Boxes className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Navbar */}
      <nav className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                VerifyChain
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-500">
                Zero-Knowledge Notarization
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/verify"
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Public Verify Portal
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 px-3 py-1.5">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                {user?.username?.charAt(0).toUpperCase() || 'U'}
              </div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {user?.username}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6">
        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Chain Blocks
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              {loading ? '—' : totalBlocks}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              My Documents
            </div>
            <div className="mt-2 text-3xl font-extrabold text-blue-600 dark:text-blue-400">
              {loading ? '—' : documents.length}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Verified
            </div>
            <div className="mt-2 text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {loading ? '—' : activeVerifiedCount}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Ledger Integrity
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              {chainValid ? 'Valid PoW' : 'Invalid'}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === tab.key
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Tab Surface */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-5 sm:p-8 shadow-sm">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Welcome back, {user?.username}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Anchor SHA-256 document fingerprints to your persistent Proof-of-Work ledger,
                  share public verification links, or test immutability with the live Tamper
                  Simulator.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('notarize')}
                  className="text-left rounded-2xl border border-blue-500/20 bg-blue-500/5 p-5 hover:border-blue-500/50 transition"
                >
                  <UploadCloud className="h-6 w-6 text-blue-600 dark:text-blue-400 mb-3" />
                  <div className="font-bold text-slate-900 dark:text-white">
                    Notarize a Document
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Hash locally in your browser (zero-knowledge) and mine onto the blockchain.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('verify')}
                  className="text-left rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 hover:border-emerald-500/50 transition"
                >
                  <ShieldCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400 mb-3" />
                  <div className="font-bold text-slate-900 dark:text-white">
                    Verify Authenticity
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Drop a file or paste a SHA-256 hash to check proof and revocation status.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('explorer')}
                  className="text-left rounded-2xl border border-purple-500/20 bg-purple-500/5 p-5 hover:border-purple-500/50 transition"
                >
                  <Boxes className="h-6 w-6 text-purple-600 dark:text-purple-400 mb-3" />
                  <div className="font-bold text-slate-900 dark:text-white">
                    Explore &amp; Tamper Lab
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Inspect every block and test how tampering breaks cryptographic chain links.
                  </p>
                </button>
              </div>

              {documents.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                      Recent Notarizations
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('documents')}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      View all ({documents.length}) &rarr;
                    </button>
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                    {documents.slice(0, 3).map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">
                            {doc.filename}
                          </p>
                          <p className="text-xs text-slate-500">
                            Block #{doc.block_index} · {new Date(doc.uploaded_at).toLocaleString()}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            doc.is_revoked
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {doc.is_revoked ? 'Revoked' : 'Verified'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'notarize' && (
            <NewUploadDocument onUploadSuccess={() => void loadData()} />
          )}

          {activeTab === 'documents' && (
            <MyDocuments
              documents={documents}
              onChanged={() => void loadData()}
              onGoNotarize={() => setActiveTab('notarize')}
            />
          )}

          {activeTab === 'verify' && <NewVerifyDocument />}

          {activeTab === 'explorer' && <NewBlockchainExplorer />}
        </div>
      </main>
    </div>
  );
};

export default NewDashboard;