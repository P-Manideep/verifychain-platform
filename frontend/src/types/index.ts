export interface User {
  id: number;
  username: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface DocumentRecord {
  id: number;
  filename: string;
  file_hash: string;
  file_size: number;
  notes?: string | null;
  block_index: number | null;
  block_hash: string | null;
  uploaded_at: string;
  is_verified: boolean;
  is_revoked: boolean;
  revoked_at?: string | null;
  revocation_reason?: string | null;
  revocation_block_index?: number | null;
}

export interface VerifyResult {
  verified: boolean;
  status: 'authentic' | 'revoked' | 'not_found' | 'invalid';
  message: string;
  file_hash: string;
  filename?: string | null;
  file_size?: number | null;
  notes?: string | null;
  uploaded_at?: string | null;
  uploader?: string | null;
  block_index?: number | null;
  block_hash?: string | null;
  revoked_at?: string | null;
  revocation_reason?: string | null;
  revocation_block_index?: number | null;
}

export interface BlockRecord {
  index: number;
  timestamp: string;
  data: Record<string, unknown>;
  previous_hash: string;
  hash: string;
  nonce: number;
}

export interface BlockchainInfo {
  total_blocks: number;
  difficulty: number;
  latest_block_hash: string;
  is_valid: boolean;
}