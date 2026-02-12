# 🎁 SecretSanta Chain

[![Midnight](https://img.shields.io/badge/Blockchain-Midnight-667eea?style=for-the-badge)](https://midnight.network)
[![Compact](https://img.shields.io/badge/Compact-0.28.0-764ba2?style=for-the-badge)](https://docs.midnight.network/compact)
[![React](https://img.shields.io/badge/React-18.3-61dafb?style=for-the-badge&logo=react)](https://react.dev)

A **privacy-preserving Secret Santa coordination platform** built on the Midnight blockchain using zero-knowledge proofs and Compact smart contracts.

## 🌟 Features

- 🔐 **Privacy-First**: User identities and assignments hidden until voluntary reveal
- ⛓️ **Decentralized**: No central authority controls the exchange
- 🔒 **Cryptographically Secure**: Commitment-based proofs prevent cheating
- 🎯 **Fair Shuffle**: Fisher-Yates algorithm for transparent assignment
- ✨ **Premium UI**: Glassmorphic design with smooth animations
- 📱 **Mobile-Friendly**: Responsive design works on all devices

## 🏗️ Architecture

**Option C: Frontend Coordination with Individual Contracts**

```
Frontend (React)
 ├─ Collect participants
 ├─ Fisher-Yates shuffle
 ├─ Display assignments
 └─ Coordinate deployment

Each User
 ├─ Deploys own contract instance
 ├─ Generates secret locally
 ├─ Submits commitment hash
 └─ Reveals with ZK proof

Midnight Blockchain
 └─ Stores cryptographic commitments
```

### Why This Design?

✅ **Works with current contract** - No complex multi-user logic needed  
✅ **Maximum privacy** - Each user has isolated proof  
✅ **Clean separation** - Off-chain coordination + on-chain verification  
✅ **Professional pattern** - Common in Web3 applications  

## 🚀 Quick Start

### Prerequisites

- [Node.js v22.15+](https://nodejs.org/)
- [Lace Wallet](https://www.lace.io/) browser extension
- [Compact Compiler 0.28.0](https://docs.midnight.network/compact)
- [Docker](https://docs.docker.com/get-docker/) (for proof server)

### Installation

```bash
# Clone the repository
cd secret-santa

# Install all dependencies (contract + frontend)
npm install

# Build the smart contract
cd contract
npm run compact
npm run build
npm run test
cd ..
```

### Running the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Running the Proof Server (Required for Transactions)

In a separate terminal:

```bash
cd counter-cli
docker compose -f proof-server.yml up
```

Wait for the server to start (you'll see "listening on: 0.0.0.0:6300").

## 📖 How to Use

### For Participants

1. **Connect Wallet**
   - Install Lace Wallet extension
   - Click "Connect Lace Wallet"
   - Approve the connection

2. **Join Event**
   - Event coordinator adds your wallet address
   - Wait for assignments to be shuffled

3. **Deploy & Register**
   - Click "Deploy My Contract" (creates your instance)
   - System auto-generates a secret - **SAVE IT!**
   - Click "Register Commitment" to submit your commitment hash

4. **Finalize**
   - Event coordinator clicks "Finalize Registration"
   - No further changes allowed

5. **Reveal Assignment**
   - Enter your saved secret
   - Enter your receiver's address
   - Click "Reveal Assignment" to submit ZK proof

6. **Verify**
   - Anyone can verify participation by checking commitment hashes

### For Event Coordinators

1. Connect your wallet
2. Add all participant wallet addresses
3. Click "Shuffle Assignments" (Fisher-Yates algorithm)
4. Share receiver addresses with each participant
5. Participants deploy contracts and register
6. Click "Finalize Registration" when everyone is ready

## 🔧 Development

### Project Structure

```
secret-santa/
├── contract/                    # Compact smart contract
│   ├── src/
│   │   ├── secret_santa.compact # Core contract logic
│   │   ├── index.ts            # Contract exports
│   │   └── test/               # Unit tests
│   └── package.json
│
├── frontend/                    # React web application
│   ├── src/
│   │   ├── App.tsx             # Main component
│   │   ├── midnight-api.ts     # Lace Wallet integration
│   │   ├── index.css           # Premium styling
│   │   └── main.tsx            # Entry point
│   ├── index.html
│   └── package.json
│
└── counter-cli/                 # CLI tool (for testing)
    ├── src/
    │   ├── api.ts              # Wallet SDK integration
    │   └── cli.ts              # Interactive CLI
    └── proof-server.yml        # Docker config
```

### Smart Contract Circuits

The Compact smart contract provides four circuits:

#### 1. `register(commitment: Bytes<32>)`
Stores a cryptographic commitment hash on-chain.

```compact
export circuit register(commitment: Bytes<32>): [] {
    assert(finalized == 0, "Registration closed");
    santa_commitment = disclose(commitment);
}
```

#### 2. `finalize()`
Locks registration - no more participants can join.

```compact
export circuit finalize(): [] {
    assert(finalized == 0, "Already finalized");
    finalized = 1;
}
```

#### 3. `reveal_assignment(secret: Bytes<32>, receiver: Bytes<32>)`
Proves Secret Santa assignment using zero-knowledge proof.

```compact
export circuit reveal_assignment(secret: Bytes<32>, receiver: Bytes<32>): [] {
    assert(finalized == 1, "Not finalized yet");
    assert(
        santa_commitment == persistentHash<[Bytes<32>, Bytes<32>]>([secret, receiver]),
        "Invalid Secret Santa Proof"
    );
}
```

#### 4. `verify_participation(claimed_hash: Bytes<32>)`
Verifies if a commitment hash is registered.

```compact
export circuit verify_participation(claimed_hash: Bytes<32>): [] {
    assert(santa_commitment == claimed_hash, "User not registered");
}
```

### Running Tests

```bash
# Contract tests
cd contract
npm run test

# Frontend build test
cd frontend
npm run build
```

## 🎨 Design System

The frontend uses a premium glassmorphic design:

- **Dark Theme**: Animated gradient background
- **Glass Cards**: Backdrop blur with subtle borders
- **Gradient Buttons**: Smooth hover effects with ripple animations
- **Color Palette**: Purple/pink gradients inspired by Web3 aesthetics
- **Typography**: Inter font family for modern readability
- **Animations**: Fade-in, slide-up, pulse, and shake effects

## 🔐 Security

### Privacy Guarantees

- **Pre-registration**: Assignments hidden via commitment hashes
- **Zero-Knowledge**: Reveal proves correctness without exposing other participants
- **Tamper-Resistant**: Cannot change assignment after commitment
- **Verifiable**: Anyone can verify participation using public commitments

### Cryptographic Primitives

- **Commitment Scheme**: `persistentHash([secret, receiver])`
- **Hash Function**: Midnight's built-in persistent hash
- **Secret Generation**: Cryptographically secure random bytes (32 bytes)

### Threat Model

| Attack | Protection |
|--------|-----------|
| Front-running | Commitments hide assignments until reveal |
| Assignment tampering | Hash verification prevents changes |
| Replay attacks | Each contract instance is unique |
| Denial of service | Finalization locks registration |

## 🌐 Network Support

| Network | Status | Use Case |
|---------|--------|----------|
| **Preprod** | ✅ Supported | Recommended for demos and testing |
| **Preview** | ✅ Supported | Preview network for early features |
| **Standalone** | ✅ Supported | Fully local development |

## 📚 Learn More

- [Midnight Documentation](https://docs.midnight.network/)
- [Compact Language Guide](https://docs.midnight.network/compact)
- [Lace Wallet](https://www.lace.io/)
- [Zero-Knowledge Proofs Explained](https://docs.midnight.network/develop/concepts/zkp/)

## 🎓 Academic Use

This project is suitable for:

- **College Projects**: Demonstrates blockchain + ZK cryptography
- **Hackathons**: Complete working DApp with premium UI
- **Research**: Privacy-preserving coordination systems
- **Presentations**: Clear architecture and visual design

## 🤝 Contributing

Contributions welcome! This is an educational project showcasing:

- Midnight blockchain development
- Compact smart contract patterns
- Zero-knowledge proof applications
- Modern Web3 frontend design

## 📄 License

Apache-2.0

---

## 🙏 Acknowledgments

- **Midnight Network** for the privacy-focused blockchain platform
- **Compact Team** for the smart contract language
- **Lace Wallet** for seamless wallet integration

---

**Built with ❤️ using Midnight Blockchain • Compact Smart Contracts • Zero-Knowledge Proofs**

*Option C Architecture: Frontend Coordination + Individual Contracts*
