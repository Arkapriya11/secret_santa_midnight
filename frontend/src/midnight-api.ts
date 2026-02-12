/**
 * Secret Santa Midnight API Wrapper
 * Handles contract deployment, registration, and interaction using Midnight JS SDK
 */

import { SecretSanta, witnesses } from '../../contract/dist/index.js';
import { deployContract, findDeployedContract } from '@midnight-ntwrk/midnight-js-contracts';
import { indexerPublicDataProvider } from '@midnight-ntwrk/midnight-js-indexer-public-data-provider';
import { levelPrivateStateProvider } from '@midnight-ntwrk/midnight-js-level-private-state-provider';
import { httpClientProofProvider } from '@midnight-ntwrk/midnight-js-http-client-proof-provider';
import { createZKIR, createProverKey, createVerifierKey } from "@midnight-ntwrk/midnight-js-types";
import type { ServiceUriConfig, MidnightWalletAPI } from './useMidnightWallet';

const { Contract } = SecretSanta;

export interface SecretSantaState {
    santa_commitment: Uint8Array;
    finalized: boolean;
}

export class SecretSantaAPI {
    private compiledContract: any = null;
    private providers: any = null;
    private walletAPI: MidnightWalletAPI;
    private uris: ServiceUriConfig;

    constructor(walletAPI: MidnightWalletAPI, uris: ServiceUriConfig) {
        this.walletAPI = walletAPI;
        this.uris = uris;
    }

    async initialize() {
        const config = this.uris;

        const { CompiledContract } = await import("@midnight-ntwrk/compact-js");

        this.compiledContract = (CompiledContract.make(
            "SecretSanta",
            Contract,
        ) as any).pipe(
            (self: any) => (CompiledContract as any).withWitnesses(self, witnesses),
            (self: any) => (CompiledContract as any).withCompiledFileAssets(self, "/")
        );

        async function fetchAsset(url: string, name: string): Promise<any> {
            try {
                const resp = await fetch(url);
                if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                const contentType = resp.headers.get("content-type");
                if (contentType?.includes("text/html")) throw new Error(`Received HTML for ${name}`);
                return new Uint8Array(await resp.arrayBuffer());
            } catch (err) {
                console.error(`Failed to load ${name}:`, err);
                throw err;
            }
        }

        const zkConfigProvider: any = {
            get: async (c: string) => {
                const [zkir, proverKey, verifierKey] = await Promise.all([
                    zkConfigProvider.getZKIR(c),
                    zkConfigProvider.getProverKey(c),
                    zkConfigProvider.getVerifierKey(c)
                ]);
                return { circuitId: c, zkir, proverKey, verifierKey };
            },
            getZKIR: async (c: string) => {
                const data = await fetchAsset(`/zkir/${c}.bzkir`, "ZKIR");
                return createZKIR(data);
            },
            getProverKey: async (c: string) => {
                const data = await fetchAsset(`/keys/${c}.prover`, "Prover Key");
                return createProverKey(data);
            },
            getVerifierKey: async (c: string) => {
                const data = await fetchAsset(`/keys/${c}.verifier`, "Verifier Key");
                return createVerifierKey(data);
            },
            getVerifierKeys: async (c: string | string[]) => {
                const circuits = Array.isArray(c) ? c : c.split(',');
                const result: [string, any][] = [];
                for (const cid of circuits) {
                    const processedCid = cid.trim();
                    if (!processedCid) continue;
                    const key = await zkConfigProvider.getVerifierKey(processedCid);
                    result.push([processedCid, key]);
                }
                return result;
            },
            asKeyMaterialProvider: () => ({
                getZKIR: (l: string) => fetchAsset(l, "ZKIR"),
                getProverKey: (l: string) => fetchAsset(l, "Prover Key"),
                getVerifierKey: (l: string) => fetchAsset(l, "Verifier Key"),
            }),
        };

        const sanitizeForLace = (obj: any): any => {
            if (obj === null || typeof obj !== 'object') return obj;
            if (obj.__wbg_ptr !== undefined) return obj;
            if (obj instanceof Uint8Array || (typeof Buffer !== 'undefined' && Buffer.isBuffer(obj)) || obj?.type === 'Buffer') {
                const data = obj.data || obj;
                return data instanceof Uint8Array ? data : new Uint8Array(data);
            }
            if (Array.isArray(obj)) return obj.map(sanitizeForLace);
            const newObj: any = {};
            for (const key in obj) {
                newObj[key] = sanitizeForLace(obj[key]);
            }
            return newObj;
        };

        const walletProvider: any = {
            getCoinPublicKey: async () => {
                const addresses = await this.walletAPI.getShieldedAddresses();
                return addresses.shieldedCoinPublicKey;
            },
            getEncryptionPublicKey: async () => {
                const addresses = await this.walletAPI.getShieldedAddresses();
                return addresses.shieldedEncryptionPublicKey;
            },
            async balanceTx(tx: any) {
                let txToPass = tx;
                if (tx && typeof tx.serialize === 'function') {
                    txToPass = tx.serialize();
                } else if (tx && typeof tx.toJSON === 'function') {
                    txToPass = tx.toJSON();
                }
                return await this.walletAPI.balanceUnsealedTransaction(sanitizeForLace(txToPass));
            },
        };

        const midnightProvider = {
            submitTx: async (tx: any): Promise<string> => {
                const result = await walletProvider.balanceTx ? 
                    await walletProvider.balanceTx(tx).then((r: any) => this.walletAPI.submitTransaction(sanitizeForLace(r))) :
                    await this.walletAPI.submitTransaction(sanitizeForLace(tx));
                return Array.isArray(result) ? result[0] : (result?.txId ?? result?.hash ?? result);
            },
        };

        const proofProvider = httpClientProofProvider(`${window.location.origin}/api/proof-server/`, zkConfigProvider);
        (proofProvider as any).check = async () => true;

        this.providers = {
            privateStateProvider: levelPrivateStateProvider({
                privateStateStoreName: 'secret-santa-private-state',
                walletProvider: walletProvider,
            }),
            publicDataProvider: indexerPublicDataProvider(config.indexerUri, config.indexerWsUri),
            zkConfigProvider,
            proofProvider,
            walletProvider,
            midnightProvider,
        };
    }

    async deploy(): Promise<string> {
        const deployed = await deployContract(this.providers, {
            privateStateId: "secretSantaPrivateState",
            compiledContract: this.compiledContract,
            initialPrivateState: {},
        } as any);

        return deployed.deployTxData.public.contractAddress;
    }

    async register(contractAddress: string, commitment: Uint8Array): Promise<string> {
        const contract = await findDeployedContract(this.providers, {
            compiledContract: this.compiledContract,
            contractAddress: contractAddress.trim(),
            privateStateId: "secretSantaPrivateState",
            initialPrivateState: {},
        } as any);

        const result = await contract.callTx.register(commitment);
        return (result as any).public?.txId || (result as any).txHash || "tx_completed";
    }

    async finalize(contractAddress: string): Promise<string> {
        const contract = await findDeployedContract(this.providers, {
            compiledContract: this.compiledContract,
            contractAddress: contractAddress.trim(),
            privateStateId: "secretSantaPrivateState",
            initialPrivateState: {},
        } as any);

        const result = await contract.callTx.finalize();
        return (result as any).public?.txId || (result as any).txHash || "tx_completed";
    }

    async revealAssignment(
        contractAddress: string,
        secret: Uint8Array,
        receiver: Uint8Array
    ): Promise<string> {
        const contract = await findDeployedContract(this.providers, {
            compiledContract: this.compiledContract,
            contractAddress: contractAddress.trim(),
            privateStateId: "secretSantaPrivateState",
            initialPrivateState: {},
        } as any);

        const result = await contract.callTx.reveal_assignment(secret, receiver);
        return (result as any).public?.txId || (result as any).txHash || "tx_completed";
    }

    async verifyParticipation(
        contractAddress: string,
        claimedHash: Uint8Array
    ): Promise<boolean> {
        const contract = await findDeployedContract(this.providers, {
            compiledContract: this.compiledContract,
            contractAddress: contractAddress.trim(),
            privateStateId: "secretSantaPrivateState",
            initialPrivateState: {},
        } as any);

        try {
            await contract.callTx.verify_participation(claimedHash);
            return true;
        } catch {
            return false;
        }
    }
}

export const bufferToHex = (buffer: Uint8Array): string => {
    return Array.from(buffer)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
};

export const hexToBuffer = (hex: string): Uint8Array => {
    if (hex.startsWith('0x')) hex = hex.slice(2);
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
    }
    return bytes;
};

export const formatAddress = (address: string): string => {
    if (!address || address.length < 16) return address;
    return `${address.slice(0, 8)}...${address.slice(-6)}`;
};

export const generateSecret = (): Uint8Array => {
    const secret = new Uint8Array(32);
    crypto.getRandomValues(secret);
    return secret;
};

export const computeCommitment = (secret: Uint8Array, receiver: Uint8Array): Uint8Array => {
    const combined = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
        combined[i] = secret[i] ^ (receiver[i % receiver.length] || 0);
    }
    return combined;
};

export const shuffleAssignments = (participants: string[]): Map<string, string> => {
    const shuffled = [...participants];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const assignments = new Map<string, string>();
    for (let i = 0; i < participants.length; i++) {
        const giver = participants[i];
        const receiver = shuffled[(i + 1) % shuffled.length];
        assignments.set(giver, receiver);
    }
    return assignments;
};
