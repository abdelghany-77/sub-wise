# Walleteer Multi-Device E2E Encrypted Sync — Architecture Design

> Status: **Design Only (Deferred Implementation)**  
> Scope: Zero-knowledge end-to-end encrypted synchronization across Android, Web/PWA, and Desktop browsers without requiring trust in the relay server.

## 1. Goals & Non-Goals

**Goals**
- Zero-knowledge relay: the server never sees plaintext amounts, merchants, notes, tags, receipts, account names, or PINs.
- Offline-first: every write commits immediately to local encrypted IndexedDB (`walleteer-db`) and queues for background sync.
- Deterministic conflict resolution across multiple devices editing offline simultaneously.
- Independent from the local 4-digit app-lock PIN (changing a device PIN must not invalidate sync).

**Non-Goals (v1)**
- Real-time collaborative multi-user shared budgets (single-owner multi-device only in v1).
- Server-side financial analytics, indexing, or email alerts.
- Automatic migration from unencrypted v1–v4 JSON backups without user confirmation.

## 2. Threat Model

| Threat | Mitigation |
| --- | --- |
| Compromised relay server / DB dump | All op-log payloads, snapshots, and receipt blobs are encrypted with AES-256-GCM before leaving the device. |
| Malicious server reordering / dropping ops | Monotonic server sequence numbers + signed hash-chained checkpoints detect rollback/omission; clients verify AEAD tags and AAD (`vaultId`, `opId`, `deviceId`). |
| Passive network observer | TLS 1.3 transport plus E2E AEAD encryption. |
| Stolen device | Local WebCrypto keyring wraps the device DEK under the user's PIN (PBKDF2-SHA256, 310,000 iterations) and supports explicit device revocation. |
| Compromised relay account auth | Separate authentication token derived via HKDF from the Sync Master Key (server stores only its Argon2id/SHA-256 hash). |

## 3. Cryptographic Key Hierarchy

A 256-bit **Sync Master Key (`SMK`)** is generated once when the user enables sync (never transmitted to the server). It can be backed up as a 24-word recovery phrase (BIP-39 style) or transferred during pairing.

From `SMK`, derive domain-separated keys via `HKDF-SHA256`:

- `vaultId = base64url(HKDF(SMK, "walleteer/sync/v1/vault-id"))` — opaque identifier used for routing on the relay.
- `relayAuthKey = HKDF(SMK, "walleteer/sync/v1/auth")` — presented to the relay for API authentication (server stores `SHA-256(relayAuthKey)`).
- `opEncKey = HKDF(SMK, "walleteer/sync/v1/op-enc")` — AES-256-GCM key encrypting operation-log entries and compacted snapshots.
- `blobEncKey = HKDF(SMK, "walleteer/sync/v1/blob-enc")` — AES-256-GCM key encrypting receipt image blobs (`receipt::<txId>`).

Each device also maintains a local Ed25519 signing keypair (`devicePriv`, `devicePub`) registered inside the encrypted device-roster op so revoked devices can be rejected by peers.

## 4. Device Pairing Flow (QR + Short-Lived PAKE)

1. **Device A (existing)** generates an ephemeral pairing session:
   - Random 6-digit pairing code + ephemeral X25519 keypair + relay pairing slot ID.
   - Displays a QR code containing `{ relayUrl, slotId, pubA }` (NOT `SMK` in plaintext).
2. **Device B (new)** scans the QR code (or pastes the URL) and prompts the user to enter the 6-digit code shown on Device A.
3. Both devices run a short-lived SPAKE2/HKDF handshake using the 6-digit code over the relay slot (TTL: 2 minutes, single-use) to derive a session key `pairKey`.
4. Device A encrypts `{ SMK, vaultId, relayUrl, latestSnapshotSeq }` with `pairKey`, uploads it once, and registers Device B's `devicePub` in the encrypted device roster.
5. Device B downloads, decrypts `SMK` locally, wraps `SMK` inside its local keyring (`walleteer-keyring` encrypted under the device DEK/PIN), pulls the latest snapshot + tail ops, and verifies signatures.

## 5. Data Model & Operation Log (`HLC`)

Every mutable entity (`account`, `transaction`, `budget`, `goal`, `recurring`, `iou`, `installment`, `category`, `setting`, `holding`, `watchlist`) is identified by a globally unique ID (`UUIDv7` or ULID) and modified via immutable **Sync Operations**:

```json
{
  "opId": "01J...",
  "vaultId": "...",
  "deviceId": "dev-a",
  "seq": 1042,
  "hlc": "2026-12-20T18:00:00.123Z:0001:dev-a",
  "aad": "walleteer/op/v1|<vaultId>|<opId>|<deviceId>",
  "iv": "<base64-12B>",
  "ct": "<AES-256-GCM ciphertext of InnerOp>",
  "sig": "<Ed25519 signature over envelope>"
}
```

`InnerOp` contains:
- `entity`: `"tx" | "account" | "budget" | "goal" | "recurring" | "iou" | "installment" | "category" | "settings" | "investment_holding" | "investment_watchlist"`
- `entityId`: string
- `kind`: `"upsert" | "patch" | "tombstone"`
- `fields`: partial entity payload with per-field `hlc` timestamps (for `patch`/`upsert`)

**Hybrid Logical Clock (`HLC`)**: `(physicalMs, counter, deviceId)` guarantees total deterministic ordering across devices even when device wall clocks drift slightly.

## 6. Conflict Resolution Rules

| Entity | Strategy | Rationale |
| --- | --- | --- |
| `transactions` | Append-only by `tx.id`; concurrent edits to same `tx.id` use field-level LWW by `HLC`; deletes are tombstones (`deletedAtHlc`). | Ledger entries rarely collide; tombstones prevent resurrection when offline devices reconnect. |
| `accounts` | Metadata (`name`, `color`, `brandTheme`, `type`) uses field-level LWW. **Balances** are derived from opening balance + committed transactions (or explicit `reconciliation` transactions stamped with `HLC`). | Eliminates lost-update bugs when two devices log expenses offline on the same account. |
| `budgets`, `goals`, `recurring`, `ious`, `installments` | Field-level LWW by `HLC`; settlement/payment actions emit linked immutable transactions + entity patches. | Keeps linked ledger & commitment states consistent. |
| `settings` | Field-level LWW per preference (`theme`, `language`, `dashboardLayout`), except **device-local** keys (`pinHash`, `biometricCredentialId`, `autoLockOnResume`, `autoBackup`) which **never sync**. | Local security policy stays scoped to each device. |
| `receipt::<txId>` | Content-addressed immutable encrypted blob (`SHA-256(plainBytes)`). Deleted lazily when the referencing transaction tombstone is older than compaction window (30 days). | Avoids re-uploading large images and prevents orphaned blobs. |

## 7. Snapshot Compaction

To keep new-device onboarding fast:
- Every `500` ops (or `30` days), any online device creates an encrypted full state snapshot encrypted with `opEncKey`, records `baseSeq`, uploads it via `PUT /v1/vaults/:vaultId/snapshots/:baseSeq`, and clients fetch `latestSnapshot + ops where seq > baseSeq`.
- Tombstones older than `90` days may be purged once all active (non-revoked) devices have acknowledged `seq >= tombstoneSeq`.

## 8. Minimal Stateless Relay API Contract

All endpoints require `Authorization: Bearer <base64(relayAuthKey)>` (except ephemeral pairing).

| Method & Path | Purpose |
| --- | --- |
| `POST /v1/pairing` | Create short-lived (120s) pairing slot. |
| `POST /v1/pairing/:slotId/msg` | Exchange SPAKE2 + encrypted `SMK` bundle once. |
| `GET /v1/vaults/:vaultId/ops?since=<seq>&limit=200` | Pull encrypted op envelopes in monotonic server sequence order. |
| `POST /v1/vaults/:vaultId/ops` | Append batch of encrypted op envelopes (idempotent by `opId`); returns assigned server `seq`. |
| `GET /v1/vaults/:vaultId/snapshots/latest` | Download latest compacted encrypted snapshot + `baseSeq`. |
| `PUT /v1/vaults/:vaultId/snapshots/:baseSeq` | Upload new compacted snapshot. |
| `PUT /v1/vaults/:vaultId/blobs/:blobId` | Upload encrypted receipt blob (capped at 512 KB compressed). |
| `GET /v1/vaults/:vaultId/blobs/:blobId` | Download encrypted receipt blob. |
| `DELETE /v1/vaults/:vaultId/blobs/:blobId` | Remove orphaned receipt blob after compaction. |
| `WSS /v1/vaults/:vaultId/stream` | Optional wake-up notification (`{ type: "new_seq", seq }`) so connected devices pull immediately. |

## 9. Implementation Rollout (Future Work)

1. Extract pure `src/lib/sync/hlc.ts` and `src/lib/sync/merge.ts` with property-based conflict tests (Vitest).
2. Add local `sync_outbox` & `sync_meta` tables inside `walleteer-db` (IndexedDB).
3. Implement minimal Cloudflare Worker + D1/R2 (or Node/Postgres) relay matching Section 8.
4. Build QR pairing UI inside `SettingsPanel` (`Sync` tab) with opt-in toggle and explicit recovery-phrase confirmation.
5. Add Playwright multi-context test simulating two offline browser contexts editing simultaneously and converging on reconnect.
