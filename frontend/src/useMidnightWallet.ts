/**
 * React Hook for Midnight Lace Wallet Integration
 * Based on KYC-Midnight example
 */

import { useState, useCallback } from 'react';

declare global {
    interface Window {
        midnight?: {
            mnLace?: any;
        };
    }
}

export interface WalletState {
    address: string;
    coinPublicKey: string;
    encryptionPublicKey: string;
}

export interface ServiceUriConfig {
    indexerUri: string;
    indexerWsUri: string;
    proverServerUri: string;
}

export interface MidnightWalletAPI {
    getUnshieldedAddress(): Promise<{ unshieldedAddress: string }>;
    getShieldedAddresses(): Promise<{ 
        shieldedAddress: string;
        shieldedCoinPublicKey: string;
        shieldedEncryptionPublicKey: string;
    }>;
    submitTransaction(tx: unknown): Promise<any>;
    balanceUnsealedTransaction(tx: unknown): Promise<any>;
    proveTransaction(tx: unknown): Promise<any>;
    getConfiguration(): Promise<any>;
}

export interface MidnightWalletState {
    state: WalletState;
    uris: ServiceUriConfig;
    walletAPI: MidnightWalletAPI;
}

export function useMidnightWallet() {
    const [walletState, setWalletState] = useState<MidnightWalletState | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const connectWallet = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const wallet = window.midnight?.mnLace;
            if (!wallet) {
                throw new Error('Please install Lace Beta Wallet for Midnight Network');
            }

            console.log('Connecting to Lace Wallet...', wallet);

            const walletAPI = await wallet.connect('undeployed') as MidnightWalletAPI;

            const config = await walletAPI.getConfiguration();
            const uris: ServiceUriConfig = {
                indexerUri: config.indexerUri,
                indexerWsUri: config.indexerWsUri,
                proverServerUri: config.proverServerUri || 'http://localhost:6300'
            };

            const addresses = await walletAPI.getShieldedAddresses();
            const state: WalletState = {
                address: addresses.shieldedAddress,
                coinPublicKey: addresses.shieldedCoinPublicKey,
                encryptionPublicKey: addresses.shieldedEncryptionPublicKey
            };

            setWalletState({ state, uris, walletAPI });
            setIsConnected(true);

            return { state, uris, walletAPI };
        } catch (err) {
            console.error('Connection failed:', err);
            const message = err instanceof Error ? err.message : 'Connection failed';
            setError(message);
            throw err;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const disconnectWallet = useCallback(async () => {
        setWalletState(null);
        setIsConnected(false);
        setError(null);
    }, []);

    return {
        connectWallet,
        disconnectWallet,
        walletState,
        isConnected,
        isLoading,
        error,
    };
}
