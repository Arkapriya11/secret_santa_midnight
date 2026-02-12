# Session Handoff: Secret Santa on Midnight

**Date:** 2026-02-12
**Project:** Secret Santa DApp on Midnight Network
**Architecture:** Option C (Frontend Coordination + Individual Contracts)

## 📌 Project Overview
- A privacy-preserving Secret Santa application.
- Uses **Midnight Network** (ZK proofs).
- **Architecture**:
  - Frontend (React) shuffles participants off-chain.
  - Each participant deploys their **own contract instance** to commit to a secret.
  - After global finalization, participants reveal their assignments using ZK proofs.
- **Wallet**: Lace Wallet (v4.0.0 API).

## ✅ Current Status
1.  **Wallet Connection**: **WORKING**.
    - Successfully connects to Lace Wallet.
    - Network ID set to `'undeployed'` (for local/devnet).
    - Retrieves addresses and keys correctly.
2.  **Dependencies**: **UPDATED**.
    - All `@midnight-ntwrk/*` packages upgraded to `^4.0.0` in `frontend/package.json`.
    - This aligns with the wallet's `apiVersion: '4.0.0'`.
3.  **Smart Contract**: **READY**.
    - Compiled successfully.
    - Exports `SecretSanta` and `witnesses` correctly in `contract/dist/`.

## 🛑 Critical Blockers (Immediate Action Required)
1.  **Runtime Error: `getProvingProvider` is not a function**
    - **Issue**: The `WalletAPI` (ConnectedAPI v4) type definition includes `getProvingProvider`, but at runtime (connected to `'undeployed'`), the method is **MISSING** from the wallet object.
    - **Impact**: Cannot generate ZK proofs via the wallet (deployment fails).
    - **Proposed Fix**: Check if `undeployed` network supports this. Fallback to a **local proof server** configuration if the wallet refuses to provide one.

2.  **TypeScript Errors in `midnight-api.ts`**
    - **Issue**: `Transaction` type from `@midnight-ntwrk/ledger` is generic and requires type arguments.
    - **Issue**: `balanceTx` return type mismatch (`Promise<Transaction>` vs `Promise<FinalizedTransaction>`).
    - **Issue**: `deployContract` options object has strict type checking failure on `privateStateKey`.

## 📝 Recent Changes
- **Refactored `midnight-api.ts`**:
  - Updated to use `ConnectedAPI` from `@midnight-ntwrk/dapp-connector-api`.
  - Implemented `walletProvider` adapter for `levelPrivateStateProvider`.
  - Added `balanceTx` implementation (but with type errors).
- **Updated `useMidnightWallet.ts`**:
  - Changed network ID to `'undeployed'`.
  - Removed unused types.

## 🚀 Next Steps for Development
1.  **Fix `midnight-api.ts` Type Errors**:
    - Correct `Transaction` generics usage.
    - Ensure `balanceTx` returns the correct compatible type for `WalletProvider`.
    - Fix `deployContract` options structure (verify `privateStateKey` vs `privateStateId`).

2.  **Solve Proof Generation**:
    - **Option A**: If `getProvingProvider` is permanently missing for local dev, implement a local `ProofProvider` using `zkConfigProvider` directly (if possible) or connect to a standalone proof server (docker).
    - **Option B**: Check if a different Network ID (e.g., `testnet` or `devnet`) exposes the provider, though `undeployed` is standard for local.

3.  **Verify Deployment**:
    - Once types and provider are fixed, test `SecretSantaAPI.deploy()`.

## 📂 Key Files
- `frontend/src/midnight-api.ts` (Core logic, currently broken types)
- `frontend/src/useMidnightWallet.ts` (Working wallet connection)
- `frontend/package.json` (Dependencies v4.0.0)
- `contract/src/secret_santa.compact` (Contract source)
