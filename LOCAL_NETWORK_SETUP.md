# 🔗 Using Existing Midnight Local Network

## Setup Summary

Your SecretSanta Chain frontend is now configured to use the **existing midnight-local-network** containers that are already running.

---

## Network Services (midnight-local-network)

The following services should be running in `~/secret-santa-midnight/midnight-local-network`:

| Service | Port | Endpoint | Status |
|---------|------|----------|--------|
| **Proof Server** | 6300 | `http://localhost:6300` | Check with Docker |
| **Midnight Node** | 9944 | `http://localhost:9944` | Check with Docker |
| **Indexer** | 8088 | `http://localhost:8088` | Check with Docker |

---

## Quick Start

### 1. Verify midnight-local-network is Running

```bash
cd /home/dasar/secret-santa-midnight/midnight-local-network

# Check if containers are running
docker compose ps

# Should show 3 services: proof-server, node, indexer
```

**If NOT running:**
```bash
docker compose up -d
```

Wait ~30 seconds for all services to start.

### 2. Verify Lace Wallet Configuration

1. Open Lace Wallet extension
2. Go to **Settings → Midnight**
3. Verify network is set to **"Undeployed"**

### 3. Fund Your Lace Wallet (If Needed)

Get your wallet's mnemonic from Lace, then:

```bash
cd /home/dasar/secret-santa-midnight/midnight-local-network

# Fund both shielded + unshielded addresses and register DUST
yarn fund-and-register-dust "your twelve word mnemonic here"
```

This will:
- Fund your shielded address
- Fund your unshielded address  
- Register NIGHT UTXOs for DUST generation

**Wait ~10 seconds** for DUST to generate.

### 4. Start SecretSanta Frontend

```bash
cd /home/dasar/secret-santa-midnight/secret-santa/frontend

# Install dependencies (first time only)
npm install

# Start dev server
npm run dev
```

Open: **http://localhost:5173**

---

## Configuration Details

The frontend uses these endpoints (configured in `network-config.ts`):

```typescript
{
  networkId: NetworkId.Undeployed,
  indexer: 'http://127.0.0.1:8088/api/v1/graphql',
  indexerWS: 'ws://127.0.0.1:8088/api/v1/graphql/ws',
  node: 'http://127.0.0.1:9944',
  proofServer: 'http://127.0.0.1:6300',
}
```

**These match your midnight-local-network exactly!** ✅

---

## Testing the Connection

### Test 1: Wallet Connection
1. Open frontend (http://localhost:5173)
2. Click "Connect Lace Wallet"
3. Should connect successfully
4. Should show your **Undeployed** address (starts with `mn_addr_undeployed...`)
5. Should show NIGHT and DUST balances

### Test 2: Contract Deployment
1. After wallet connected
2. Add some participants  
3. Shuffle assignments
4. Click "Deploy My Contract"
5. Wait for proving (uses proof-server on port 6300)
6. Lace wallet prompts for signature
7. Transaction submits to local node (port 9944)
8. Contract address appears!

---

## Troubleshooting

### Error: "Cannot connect to proof server"

**Check if proof-server is running:**
```bash
curl http://localhost:6300
# Should return some response (not connection refused)
```

**Restart midnight-local-network:**
```bash
cd /home/dasar/secret-santa-midnight/midnight-local-network
docker compose restart
```

### Error: "Insufficient DUST"

**Fund and register DUST:**
```bash
cd /home/dasar/secret-santa-midnight/midnight-local-network
yarn fund-and-register-dust "your wallet mnemonic"
```

### Error: "Lace wallet shows wrong network"

1. Open Lace Settings → Midnight
2. Switch to **"Undeployed"** network
3. Refresh the page

### Frontend doesn't detect Lace

1. Make sure Lace extension is installed
2. Refresh browser page
3. Check browser console for errors (F12)

---

## Full Testing Flow

**Scenario: 2-Person Secret Santa**

### Person 1 (You):

```bash
# 1. Fund your wallet
cd /home/dasar/secret-santa-midnight/midnight-local-network
yarn fund-and-register-dust "your lace mnemonic"

# 2. Start frontend
cd /home/dasar/secret-santa-midnight/secret-santa/frontend
npm run dev

# 3. In browser (http://localhost:5173):
# - Connect Lace Wallet
# - Add Person 1 address (your address)
# - Add Person 2 address (friend's address)
# - Shuffle Assignments
# - Deploy Contract
# - Register Commitment (save your secret!)
# - Finalize Registration
```

### Person 2 (Friend/Second Computer):

Same steps but with their own Lace wallet and mnemonic.

### Both:

After finalization, both can reveal their assignments using their saved secrets!

---

## Command Reference

### midnight-local-network Commands:

```bash
# Start services
docker compose up -d

# Check status
docker compose ps

# View logs
docker compose logs -f

# Stop services
docker compose down

# Fund wallet
yarn fund "mnemonic or address"

# Fund + register DUST
yarn fund-and-register-dust "mnemonic"
```

### SecretSanta Frontend Commands:

```bash
# Install (first time)
npm install

# Start dev server
npm run dev

# Build for production
npm run build
```

---

## Network Architecture

```
┌─────────────────────────────────────────────┐
│  Your Browser                               │
│  ├─ SecretSanta Frontend (localhost:5173)  │
│  └─ Lace Wallet Extension                  │
└──────────────────┬──────────────────────────┘
                   │
                   │ HTTP Requests
                   ↓
┌─────────────────────────────────────────────┐
│  midnight-local-network (Docker)            │
│                                             │
│  ├─ Proof Server (6300)                    │
│  │  └─ Generates ZK proofs                 │
│  │                                          │
│  ├─ Midnight Node (9944)                   │
│  │  └─ Local blockchain                    │
│  │                                          │
│  └─ Indexer (8088)                         │
│     └─ Queries blockchain state            │
└─────────────────────────────────────────────┘
```

---

## Success! 🎉

You're now using your existing midnight-local-network infrastructure with the SecretSanta Chain frontend!

No need to start separate Docker containers in the SecretSanta project - everything points to your shared local network.
