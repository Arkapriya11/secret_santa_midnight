/**
 * Midnight Network Configuration for Undeployed (Local) Network
 * 
 * This config points to the midnight-local-network Docker services:
 * - Proof Server: localhost:6300
 * - Node: localhost:9944  
 * - Indexer: localhost:8088
 * 
 * Note: Lace Wallet handles network selection (should be set to "Undeployed")
 */

export interface NetworkConfig {
    indexer: string;
    indexerWS: string;
    node: string;
    proofServer: string;
}

/**
 * Undeployed Network Configuration
 * Points to local midnight-local-network Docker containers
 */
export const UndeployedConfig: NetworkConfig = {
    indexer: 'http://127.0.0.1:8088/api/v1/graphql',
    indexerWS: 'ws://127.0.0.1:8088/api/v1/graphql/ws',
    node: 'http://127.0.0.1:9944',
    proofServer: 'http://127.0.0.1:6300',
};

/**
 * Get current network configuration
 */
export const getNetworkConfig = (): NetworkConfig => {
    return UndeployedConfig;
};

/**
 * Display network info
 */
export const getNetworkInfo = () => {
    const config = getNetworkConfig();
    return {
        name: 'Undeployed (Local)',
        network: 'undeployed',
        endpoints: {
            proofServer: config.proofServer,
            node: config.node,
            indexer: config.indexer,
        },
    };
};
