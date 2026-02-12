import { useState, useEffect } from 'react';
import { useMidnightWallet } from './useMidnightWallet';
import {
    SecretSantaAPI,
    generateSecret,
    computeCommitment,
    bufferToHex,
    hexToBuffer,
    formatAddress,
    shuffleAssignments,
} from './midnight-api';

// Types
interface Participant {
    address: string;
    contractAddress?: string;
    registered: boolean;
}

interface EventState {
    participants: Participant[];
    assignments: Map<string, string>;
    eventFinalized: boolean;
}

function App() {
    // Use Midnight Wallet hook
    const {
        connectWallet,
        disconnectWallet,
        walletState,
        isConnected,
        isLoading: _walletLoading,
        error: _walletError,
    } = useMidnightWallet();

    // API Instance
    const [api, setApi] = useState<SecretSantaAPI | null>(null);

    // Initialize API when wallet connects
    useEffect(() => {
        const initApi = async () => {
            if (walletState && isConnected) {
                try {
                    const newApi = new SecretSantaAPI(walletState.walletAPI, walletState.uris);
                    await newApi.initialize();
                    setApi(newApi);
                } catch (e) {
                    console.error('Failed to initialize API:', e);
                }
            } else {
                setApi(null);
            }
        };
        initApi();
    }, [walletState, isConnected]);

    // Event state
    const [event, setEvent] = useState<EventState>({
        participants: [],
        assignments: new Map(),
        eventFinalized: false,
    });

    // User's Secret Santa state
    const [myContract, setMyContract] = useState<string>('');
    const [mySecret, setMySecret] = useState<Uint8Array | null>(null);
    const [myReceiver, setMyReceiver] = useState<string>('');
    const [myCommitment, setMyCommitment] = useState<string>('');
    const [registrationFinalized, setRegistrationFinalized] = useState(false);

    // UI state
    const [loading, setLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // Input states
    const [newParticipantAddress, setNewParticipantAddress] = useState('');
    const [revealSecretInput, setRevealSecretInput] = useState('');
    const [revealReceiverInput, setRevealReceiverInput] = useState('');
    const [verifyHashInput, setVerifyHashInput] = useState('');

    // Handlers
    const handleConnectWallet = async () => {
        try {
            setError('');
            await connectWallet();
            setSuccess('Wallet connected successfully!');
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to connect wallet');
        }
    };

    const handleDisconnectWallet = async () => {
        await disconnectWallet();
        setSuccess('Wallet disconnected');
        setTimeout(() => setSuccess(''), 3000);
    };

    const handleAddParticipant = () => {
        if (!newParticipantAddress.trim()) {
            setError('Please enter a valid wallet address');
            return;
        }

        // Check for duplicates
        if (event.participants.some((p) => p.address === newParticipantAddress)) {
            setError('This participant is already added');
            return;
        }

        setEvent((prev) => ({
            ...prev,
            participants: [
                ...prev.participants,
                { address: newParticipantAddress, registered: false },
            ],
        }));

        setNewParticipantAddress('');
        setSuccess('Participant added!');
        setTimeout(() => setSuccess(''), 2000);
    };

    const handleRemoveParticipant = (address: string) => {
        setEvent((prev) => ({
            ...prev,
            participants: prev.participants.filter((p) => p.address !== address),
        }));
    };

    const handleShuffleAssignments = () => {
        if (event.participants.length < 2) {
            setError('Need at least 2 participants for Secret Santa');
            return;
        }

        const addresses = event.participants.map((p) => p.address);
        const assignments = shuffleAssignments(addresses);

        setEvent((prev) => ({
            ...prev,
            assignments,
        }));

        // Set my receiver if I'm a participant
        const myReceiverAddr = walletState ? assignments.get(walletState.state.address) : null;
        if (myReceiverAddr) {
            setMyReceiver(myReceiverAddr);
        }

        setSuccess('Assignments shuffled! Check your receiver below.');
        setTimeout(() => setSuccess(''), 3000);
    };

    const handleDeployContract = async () => {
        try {
            setLoading(true);
            setLoadingMessage('Deploying your Secret Santa contract...');
            setError('');

            // Deploy contract
            if (!api) throw new Error("API not ready");
            const contractAddress = await api.deploy();
            setMyContract(contractAddress);

            setSuccess(`Contract deployed at: ${contractAddress}`);
            setTimeout(() => setSuccess(''), 5000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Contract deployment failed');
        } finally {
            setLoading(false);
            setLoadingMessage('');
        }
    };

    const handleRegister = async () => {
        if (!myContract) {
            setError('Please deploy your contract first');
            return;
        }

        if (!myReceiver) {
            setError('No receiver assigned. Please shuffle assignments first.');
            return;
        }

        try {
            setLoading(true);
            setLoadingMessage('Generating secret and registering...');
            setError('');

            // Generate secret
            const secret = generateSecret();
            setMySecret(secret);

            // Compute commitment
            const receiverBytes = hexToBuffer(myReceiver.replace(/^0x/, ''));
            const commitment = computeCommitment(secret, receiverBytes);
            setMyCommitment(bufferToHex(commitment));

            // Register on blockchain
            if (!api) throw new Error("API not ready");
            await api.register(myContract, commitment);

            setSuccess('✅ Registered successfully! Save your secret!');
            setTimeout(() => setSuccess(''), 5000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Registration failed');
        } finally {
            setLoading(false);
            setLoadingMessage('');
        }
    };

    const handleFinalize = async () => {
        if (!myContract) {
            setError('No contract deployed');
            return;
        }

        try {
            setLoading(true);
            setLoadingMessage('Finalizing registration...');
            setError('');

            if (!api) throw new Error("API not ready");
            await api.finalize(myContract);
            setRegistrationFinalized(true);

            setSuccess('✅ Registration finalized! No more changes allowed.');
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Finalization failed');
        } finally {
            setLoading(false);
            setLoadingMessage('');
        }
    };

    const handleReveal = async () => {
        if (!myContract) {
            setError('No contract deployed');
            return;
        }

        if (!revealSecretInput || !revealReceiverInput) {
            setError('Please enter both secret and receiver address');
            return;
        }

        try {
            setLoading(true);
            setLoadingMessage('Revealing assignment with zero-knowledge proof...');
            setError('');

            const secret = hexToBuffer(revealSecretInput);
            const receiver = hexToBuffer(revealReceiverInput.replace(/^0x/, ''));

            if (!api) throw new Error("API not ready");
            await api.revealAssignment(myContract, secret, receiver);

            setSuccess('✅ Assignment revealed and verified!');
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Reveal failed - wrong secret or receiver?');
        } finally {
            setLoading(false);
            setLoadingMessage('');
        }
    };

    const handleVerify = async () => {
        if (!myContract) {
            setError('No contract deployed');
            return;
        }

        if (!verifyHashInput) {
            setError('Please enter a commitment hash to verify');
            return;
        }

        try {
            setLoading(true);
            setLoadingMessage('Verifying participation...');
            setError('');

            const hash = hexToBuffer(verifyHashInput);
            if (!api) throw new Error("API not ready");
            const verified = await api.verifyParticipation(myContract, hash);

            if (verified) {
                setSuccess('✅ Participation verified!');
            } else {
                setError('❌ Participation not verified - user not registered');
            }

            setTimeout(() => {
                setSuccess('');
                setError('');
            }, 3000);
        } catch (err) {
            setError('Verification failed');
        } finally {
            setLoading(false);
            setLoadingMessage('');
        }
    };

    return (
        <div className="app-container">
            {/* Header */}
            <header className="header">
                <h1 className="header-title">🎁 SecretSanta Chain</h1>
                <p className="header-subtitle">
                    Privacy-Preserving Gift Exchange on Midnight Blockchain
                </p>
            </header>

            {/* Loading Overlay */}
            {loading && (
                <div className="loading-overlay">
                    <div className="loading-spinner-large"></div>
                    <p>{loadingMessage}</p>
                </div>
            )}

            {/* Success/Error Messages */}
            {success && (
                <div className="glass-card" style={{ background: 'rgba(81, 207, 102, 0.1)' }}>
                    <p className="text-success">{success}</p>
                </div>
            )}

            {error && (
                <div className="glass-card shake" style={{ background: 'rgba(255, 107, 107, 0.1)' }}>
                    <p className="text-error">{error}</p>
                </div>
            )}

            {/* Wallet Connection */}
            <div className="glass-card">
                <div className="card-header">
                    <h2 className="card-title">1️⃣ Wallet Connection</h2>
                    {isConnected ? (
                        <span className="status-badge status-connected">Connected</span>
                    ) : (
                        <span className="status-badge status-disconnected">Disconnected</span>
                    )}
                </div>

                {!isConnected ? (
                    <button className="btn btn-primary" onClick={handleConnectWallet}>
                        Connect Lace Wallet
                    </button>
                ) : (
                    <div>
                        <p>
                            <strong>Address:</strong> {formatAddress(walletState?.state.address || '')}
                        </p>
                        <p>
                            <strong>Network:</strong> {walletState?.uris.proverServerUri ? 'Undeployed (Local)' : 'Not connected'}
                        </p>
                        <p>
                            <strong>Indexer:</strong> {walletState?.uris.indexerUri || 'N/A'}
                        </p>
                        <button className="btn btn-secondary mt-md" onClick={handleDisconnectWallet}>
                            Disconnect
                        </button>
                    </div>
                )}
            </div>

            {/* Event Coordinator - Only show if wallet connected */}
            {isConnected && (
                <>
                    {/* Participant Management */}
                    <div className="glass-card">
                        <div className="card-header">
                            <h2 className="card-title">2️⃣ Event Coordinator</h2>
                            <span className="card-badge">{event.participants.length} Participants</span>
                        </div>

                        <div className="input-group">
                            <label className="input-label">Add Participant Wallet Address</label>
                            <input
                                type="text"
                                className="input input-code"
                                placeholder="0x... or mn_addr_..."
                                value={newParticipantAddress}
                                onChange={(e) => setNewParticipantAddress(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && handleAddParticipant()}
                            />
                        </div>

                        <button className="btn btn-primary" onClick={handleAddParticipant}>
                            Add Participant
                        </button>

                        {/* Participants List */}
                        {event.participants.length > 0 && (
                            <div className="mt-lg">
                                <h3>Participants:</h3>
                                {event.participants.map((p, idx) => (
                                    <div
                                        key={idx}
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            padding: '0.5rem',
                                            marginBottom: '0.5rem',
                                            background: 'var(--bg-glass)',
                                            borderRadius: 'var(--radius-md)',
                                        }}
                                    >
                                        <span className="input-code">{formatAddress(p.address)}</span>
                                        <button
                                            className="btn btn-secondary"
                                            style={{ padding: '0.5rem 1rem' }}
                                            onClick={() => handleRemoveParticipant(p.address)}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Shuffle Button */}
                        {event.participants.length >= 2 && !event.eventFinalized && (
                            <button className="btn btn-success mt-lg" onClick={handleShuffleAssignments}>
                                🎲 Shuffle Assignments (Fisher-Yates)
                            </button>
                        )}

                        {/* Show my receiver */}
                        {myReceiver && (
                            <div
                                className="mt-lg"
                                style={{
                                    padding: 'var(--spacing-md)',
                                    background: 'var(--gradient-primary)',
                                    borderRadius: 'var(--radius-lg)',
                                }}
                            >
                                <h3>🎯 Your Receiver:</h3>
                                <p className="input-code" style={{ fontSize: '1rem', color: 'white' }}>
                                    {formatAddress(myReceiver)}
                                </p>
                                <p style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>
                                    Save this address! You'll need it to register.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Contract Deployment & Registration */}
                    <div className="glass-card">
                        <div className="card-header">
                            <h2 className="card-title">3️⃣ Register Your Commitment</h2>
                            {myContract && (
                                <span className="status-badge status-connected">Contract Deployed</span>
                            )}
                        </div>

                        {!myContract ? (
                            <>
                                <p className="text-muted mb-md">
                                    Deploy your own Secret Santa contract instance to participate
                                </p>
                                <button className="btn btn-primary" onClick={handleDeployContract}>
                                    Deploy My Contract
                                </button>
                            </>
                        ) : (
                            <>
                                <p>
                                    <strong>Your Contract:</strong>
                                </p>
                                <p className="input-code" style={{ wordBreak: 'break-all' }}>
                                    {myContract}
                                </p>

                                {mySecret && (
                                    <div
                                        className="mt-md"
                                        style={{
                                            padding: 'var(--spacing-md)',
                                            background: 'rgba(240, 147, 251, 0.1)',
                                            border: '2px solid var(--accent-pink)',
                                            borderRadius: 'var(--radius-md)',
                                        }}
                                    >
                                        <h3>⚠️ SAVE YOUR SECRET!</h3>
                                        <p className="text-muted mb-sm">
                                            You'll need this to reveal your assignment later
                                        </p>
                                        <p
                                            className="input-code"
                                            style={{ wordBreak: 'break-all', fontSize: '0.875rem' }}
                                        >
                                            {bufferToHex(mySecret)}
                                        </p>
                                    </div>
                                )}

                                {myCommitment && (
                                    <div className="mt-md">
                                        <p>
                                            <strong>Your Commitment Hash:</strong>
                                        </p>
                                        <p className="input-code" style={{ wordBreak: 'break-all' }}>
                                            {myCommitment}
                                        </p>
                                    </div>
                                )}

                                {!registrationFinalized && (
                                    <div className="grid grid-2 mt-lg">
                                        <button className="btn btn-primary" onClick={handleRegister}>
                                            📝 Register Commitment
                                        </button>
                                        <button className="btn btn-danger" onClick={handleFinalize}>
                                            🔒 Finalize Registration
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    {/* Reveal Assignment */}
                    <div className="glass-card">
                        <div className="card-header">
                            <h2 className="card-title">4️⃣ Reveal Your Assignment</h2>
                            {registrationFinalized && (
                                <span className="status-badge status-connected">Finalized</span>
                            )}
                        </div>

                        <p className="text-muted mb-md">
                            Prove your Secret Santa assignment with zero-knowledge proof
                        </p>

                        <div className="input-group">
                            <label className="input-label">Your Secret (from step 3)</label>
                            <input
                                type="text"
                                className="input input-code"
                                placeholder="Paste your saved secret here"
                                value={revealSecretInput}
                                onChange={(e) => setRevealSecretInput(e.target.value)}
                            />
                        </div>

                        <div className="input-group">
                            <label className="input-label">Receiver Address</label>
                            <input
                                type="text"
                                className="input input-code"
                                placeholder="Your assigned receiver's address"
                                value={revealReceiverInput}
                                onChange={(e) => setRevealReceiverInput(e.target.value)}
                            />
                        </div>

                        <button className="btn btn-success" onClick={handleReveal}>
                            🔓 Reveal Assignment
                        </button>
                    </div>

                    {/* Verify Participation */}
                    <div className="glass-card">
                        <div className="card-header">
                            <h2 className="card-title">5️⃣ Verify Participation</h2>
                        </div>

                        <p className="text-muted mb-md">
                            Check if a commitment hash is registered in your contract
                        </p>

                        <div className="input-group">
                            <label className="input-label">Commitment Hash to Verify</label>
                            <input
                                type="text"
                                className="input input-code"
                                placeholder="Enter commitment hash"
                                value={verifyHashInput}
                                onChange={(e) => setVerifyHashInput(e.target.value)}
                            />
                        </div>

                        <button className="btn btn-secondary" onClick={handleVerify}>
                            ✅ Verify
                        </button>
                    </div>
                </>
            )}

            {/* Footer */}
            <footer className="text-center mt-xl" style={{ opacity: 0.7 }}>
                <p>
                    Built with ❤️ using Midnight Blockchain &middot; Compact Smart Contracts &middot; Zero-Knowledge
                    Proofs
                </p>
                <p style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>
                    Option C Architecture: Frontend Coordination + Individual Contracts
                </p>
            </footer>
        </div>
    );
}

export default App;
