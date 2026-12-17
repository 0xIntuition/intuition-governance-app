import { defineChain, getAddress } from "viem";

// Mainnet: intuition-contracts-v2-governance config/1155.json, deployed Nov 6, 2026
// (blocks 10,565,302 to 10,565,310, governance commit 56c4553b0043e0c484e604afe3ef97447e5488d6).
// Testnet: intuition-contracts-v2-governance deployments.md and config/13579.json, deployed Dec 17, 2026
// (blocks 10,038,155 to 10,038,167, governance commit 297bde8676a934dbb1f1ed8fba902a0f0c361385)
// on the canonical public testnet core.
// Keep superseded routes out of this configuration.
const deployments = {
  mainnet: {
    chainId: 1155,
    name: "Intuition",
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || "https://rpc.intuition.systems/http",
    explorer: "https://explorer.intuition.systems",
    dao: getAddress("0x9c965C3D39beb6293ca92cd35e552963e913F4Fd"),
    plugin: getAddress("0x013d36E344ce912440Bc615f774fAD73F7d62c3D"),
    adapter: getAddress("0x83d2c9D0fc344598166533dd306034ae8E75bD0f"),
    trustBonding: getAddress("0x635bBD1367B66E7B16a21D6E5A63C812fFC00617"),
    multiVault: getAddress("0x6E35cF57A41fA15eA0EaE9C33e751b01A784Fe7e"),
    wrappedTrust: getAddress("0x81cFb09cb44f7184Ad934C09F82000701A4bF672"),
    manager: getAddress("0xbeA18ab4c83a12be25f8AA8A10D8747A07Cdc6eb"),
    managerLabel: "Admin Safe",
    upgradesTimelock: getAddress("0x321e5d4b20158648dFd1f360A79CAFc97190bAd1"),
    parametersTimelock: getAddress("0x71b0F1ABebC2DaA0b7B5C3f9b72FAa1cd9F35FEA"),
    proxyAdmin: getAddress("0xF10FEE90B3C633c4fCd49aA557Ec7d51E5AEef62"),
    deploymentBlock: 10565302n,
    tokenSymbol: "veTRUST",
    tokenDecimals: 18,
    nativeCurrency: { name: "TRUST", symbol: "TRUST", decimals: 18 },
    testnet: false,
  },
  testnet: {
    chainId: 13579,
    name: "Intuition testnet",
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || "https://testnet.rpc.intuition.systems/http",
    explorer: "https://intuition-testnet.explorer.caldera.xyz",
    dao: getAddress("0xaED37E88f3F4A95942180F13c0Ea4f02cd8A4AEf"),
    plugin: getAddress("0x234f9b9B4b8e765d2a8A98C819c52b7804ABebbA"),
    adapter: getAddress("0x99D7d9568f68ABa01d43d19052CaAde08B27A0ba"),
    trustBonding: getAddress("0xFd318c71928a59D49F1FC6D08B925a656688aD4E"),
    multiVault: getAddress("0x2Ece8D4dEdcB9918A398528f3fa4688b1d2CAB91"),
    wrappedTrust: getAddress("0xDE80b6EE63f7D809427CA350e30093F436A0fe35"),
    manager: getAddress("0x91E56c9da2E59Abb3E72862177Cd8EEEf28AA00D"),
    managerLabel: "testnet EOA",
    upgradesTimelock: getAddress("0x2c3Af9B924674096B61B72f2237B4Dc4239b7e50"),
    parametersTimelock: getAddress("0x8E1d09A611AfCcBF1EEd92Be66F518D4AEaDa649"),
    proxyAdmin: getAddress("0x8C4c28882cB14598e10b5D596CB49CDEf3c1F6D6"),
    deploymentBlock: 10038155n,
    tokenSymbol: "veTRUST",
    tokenDecimals: 18,
    nativeCurrency: { name: "Test TRUST", symbol: "tTRUST", decimals: 18 },
    testnet: true,
  },
} as const;

// Mainnet unless the build sets NEXT_PUBLIC_GOVERNANCE_NETWORK=testnet. Next.js inlines
// this value at build time, so each static build targets exactly one deployment.
export const network: keyof typeof deployments =
  process.env.NEXT_PUBLIC_GOVERNANCE_NETWORK === "testnet" ? "testnet" : "mainnet";

export const deployment = deployments[network];

// Manual transaction import and the browser-local activity it feeds. Off unless the build
// sets NEXT_PUBLIC_GOVERNANCE_IMPORT=true; the site reads everything it shows from chain.
export const importEnabled = process.env.NEXT_PUBLIC_GOVERNANCE_IMPORT === "true";

export const governanceChain = defineChain({
  id: deployment.chainId,
  name: deployment.name,
  nativeCurrency: deployment.nativeCurrency,
  rpcUrls: { default: { http: [deployment.rpcUrl] } },
  blockExplorers: { default: { name: "Blockscout", url: deployment.explorer } },
  // Canonical Multicall3, deployed at the same address on chains 1155 and 13579.
  contracts: { multicall3: { address: getAddress("0xcA11bde05977b3631167028862bE2a173976CA11") } },
  testnet: deployment.testnet,
});

// Verified receipt hashes from the testnet deployment: the creation and execution of its
// first proposal. Import is explicit; the browser still fetches and validates these receipts
// before saving any events.
const testnetFixtureTransactions = [
  "0xe8b0e667309e642bbe51a45a34a43b6459d6c812383c79c4cbe633fec6566ddc",
  "0x50d1b02772430d57f74cad1efaed9b0600996aa1f7feed950c5f3ace14d6ff43",
] as const;

export const fixtureTransactions: readonly `0x${string}`[] = deployment.testnet ? testnetFixtureTransactions : [];
