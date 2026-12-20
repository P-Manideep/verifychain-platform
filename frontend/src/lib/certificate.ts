import { DocumentRecord } from '../types';
import { formatFileSize } from './crypto';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPublicVerifyUrl(fileHash: string): string {
  return `${window.location.origin}/verify?hash=${encodeURIComponent(fileHash)}`;
}

/**
 * Generates and downloads a standalone printable Verification Certificate (.html)
 * that can be opened in any browser or saved as PDF via Print -> Save as PDF.
 */
export function downloadVerificationCertificate(doc: DocumentRecord, ownerName?: string): void {
  const verifyUrl = buildPublicVerifyUrl(doc.file_hash);
  const statusLabel = doc.is_revoked ? 'REVOKED' : 'VERIFIED ON CHAIN';
  const statusColor = doc.is_revoked ? '#dc2626' : '#059669';
  const uploadedDate = new Date(doc.uploaded_at).toLocaleString();

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>VerifyChain Certificate — ${escapeHtml(doc.filename)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; color: #0f172a; padding: 40px 20px; }
    .cert { max-width: 780px; margin: 0 auto; background: #fff; border: 2px solid #1e293b; border-radius: 16px; padding: 44px; box-shadow: 0 20px 50px rgba(15,23,42,0.08); }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 24px; margin-bottom: 28px; }
    .brand { font-size: 24px; font-weight: 800; color: #1d4ed8; letter-spacing: -0.02em; }
    .sub { font-size: 12px; color: #64748b; text-transform: uppercase; letter-spacing: 0.1em; margin-top: 4px; }
    .badge { padding: 8px 16px; border-radius: 999px; font-size: 12px; font-weight: 700; color: #fff; background: ${statusColor}; letter-spacing: 0.06em; }
    h1 { font-size: 28px; margin-bottom: 8px; }
    .lead { color: #475569; font-size: 14px; margin-bottom: 28px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; font-weight: 600; margin-bottom: 6px; }
    .value { font-size: 14px; font-weight: 600; color: #0f172a; word-break: break-all; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.5; }
    .full { margin-bottom: 16px; }
    .footer { border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 28px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #64748b; }
    a { color: #2563eb; text-decoration: none; }
    @media print { body { background: #fff; padding: 0; } .cert { box-shadow: none; } }
  </style>
</head>
<body>
  <div class="cert">
    <div class="header">
      <div>
        <div class="brand">VerifyChain</div>
        <div class="sub">Cryptographic Notarization Certificate</div>
      </div>
      <div class="badge">${statusLabel}</div>
    </div>
    <h1>Proof of Existence &amp; Integrity</h1>
    <p class="lead">This certificate confirms that the cryptographic SHA-256 fingerprint below was permanently anchored to the VerifyChain Proof-of-Work ledger.</p>
    <div class="grid">
      <div class="box"><div class="label">Document Name</div><div class="value">${escapeHtml(doc.filename)}</div></div>
      <div class="box"><div class="label">File Size</div><div class="value">${formatFileSize(doc.file_size)}</div></div>
      <div class="box"><div class="label">Notarized At (Local)</div><div class="value">${escapeHtml(uploadedDate)}</div></div>
      <div class="box"><div class="label">Blockchain Block</div><div class="value">Block #${doc.block_index ?? 'N/A'}</div></div>
      ${ownerName ? `<div class="box"><div class="label">Issuer Account</div><div class="value">${escapeHtml(ownerName)}</div></div>` : ''}
      ${doc.notes ? `<div class="box"><div class="label">Issuer Notes</div><div class="value">${escapeHtml(doc.notes)}</div></div>` : ''}
    </div>
    <div class="box full">
      <div class="label">Document SHA-256 Fingerprint</div>
      <div class="value mono">${escapeHtml(doc.file_hash)}</div>
    </div>
    <div class="box full">
      <div class="label">Block Hash</div>
      <div class="value mono">${escapeHtml(doc.block_hash ?? 'N/A')}</div>
    </div>
    <div class="box full">
      <div class="label">Public Verification URL</div>
      <div class="value mono"><a href="${escapeHtml(verifyUrl)}">${escapeHtml(verifyUrl)}</a></div>
    </div>
    <div class="footer">
      <span>Zero-Knowledge Proof: Only the SHA-256 hash is stored on-chain.</span>
      <span>Verify anytime at VerifyChain</span>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `verifychain-certificate-${doc.file_hash.slice(0, 10)}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
