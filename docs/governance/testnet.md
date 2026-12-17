# Testnet governance implementation

Implemented on the existing `development` branch, 2026-11-04. This is the first usable testnet slice of the [project plan](project-plan.md), not completion of all project milestones.

## Deployment

The source manifest is `deployments.md` and `config/13579.json` in `intuition-contracts-v2-governance`. Governance was deployed on 2026-12-17 (blocks 10,038,155 to 10,038,167) from governance commit `297bde8676a934dbb1f1ed8fba902a0f0c361385`, on the canonical public testnet core. Its contract sources and generated `abis/OptimisticTokenVotingPlugin.ts` are unchanged from commit `8434b5ce3a232364392c4bc3f5efbfdeefcc6d57`, which the bundled ABI in `packages/ui/src/governance/plugin-abi.ts` was taken from; the application does not require that repository at runtime. The earlier test deployment from November 2026 is superseded and no longer configured.

| Setting | Pinned value |
| --- | --- |
| Network | Intuition testnet, chain ID `13579` |
| RPC | `https://testnet.rpc.intuition.systems/http` |
| Explorer | `https://intuition-testnet.explorer.caldera.xyz` |
| DAO | `0xaED37E88f3F4A95942180F13c0Ea4f02cd8A4AEf` |
| Optimistic plugin | `0x234f9b9B4b8e765d2a8A98C819c52b7804ABebbA` |
| veTRUST adapter | `0x99D7d9568f68ABa01d43d19052CaAde08B27A0ba` |
| TrustBonding proxy | `0xFd318c71928a59D49F1FC6D08B925a656688aD4E` |
| MultiVault proxy | `0x2Ece8D4dEdcB9918A398528f3fa4688b1d2CAB91` |
| Wrapped testnet TRUST | `0xDE80b6EE63f7D809427CA350e30093F436A0fe35` |
| Manager (testnet EOA) | `0x91E56c9da2E59Abb3E72862177Cd8EEEf28AA00D` |
| Upgrades timelock | `0x2c3Af9B924674096B61B72f2237B4Dc4239b7e50` |
| Parameters timelock | `0x8E1d09A611AfCcBF1EEd92Be66F518D4AEaDa649` |
| TrustBonding ProxyAdmin | `0x8C4c28882cB14598e10b5D596CB49CDEf3c1F6D6` |
| Deployment block | `10038155` |

The runtime verifies chain identity, contract bytecode, plugin DAO/adapter links, adapter TrustBonding source and supported voting mode. Live reads on 2026-12-17 confirmed a 50% veto threshold, 3,600-second minimum duration, `skipL2 = true`, and a 3,600-second delay on both timelocks. The DAO holds the executor role on both timelocks. These settings are displayed from contract reads. This is real timestamp-based, decaying veTRUST, not the superseded mock-token route.

The testnet can remain idle between transactions. Confirmed proposal data, tallies and snapshot supply/power are read at a single mined block. `canExecute`, `canVeto`, current voting power, timelock readiness and pre-submit simulation use the pending block so eligibility reflects the next transaction's time. The interface labels that distinction. A ready governance proposal can still fail execution if a nested action fails; the full call is simulated before wallet submission.

## Run and exercise the fixtures

```sh
pnpm install --frozen-lockfile
pnpm --filter dao-ui dev
```

No environment file is required. `NEXT_PUBLIC_RPC_URL` optionally replaces the public RPC with another endpoint for chain 13579. `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` enables WalletConnect; injected wallets work without it. Public environment values are shipped to the browser; do not put private credentials there.

With `NEXT_PUBLIC_GOVERNANCE_IMPORT=true`, select **Import testnet fixtures** to fetch and validate two receipts: the creation and execution of the deployment's first proposal. Import never sends transactions. The transactions are pinned in `packages/ui/src/governance/deployment.ts`; the receipt logs used by unit tests are in its adjacent `__tests__/fixtures` directory.

| Proposal ID | Read-only check on 2026-12-17 |
| --- | --- |
| `611663395146932719096361147721052184496631185408` | Executed; granted proposer permission to `0x4Ff2D2D253827897210bf1f29713f8389f55C68E` |

Active, executable and vetoed states need new proposals; create one with **New proposal** as described below. A proposal detail can also be opened with `/?proposal=<decimal-id>` without importing its creation receipt.

At deployment the veTRUST holders are the manager (100 wrapped TRUST locked) and `0xB8e3452E62B45e654a300a296061597E3Cf3e039` (10 wrapped TRUST locked), both until 2028-12-14. Eligibility is always checked for the connected wallet against the proposal's snapshot. No private keys belong in the frontend.

## Supported behavior

### Setup and locking

The `/setup` page lists the full configured addresses with explorer links, live governance settings, and network connection details. It is linked from both proposal and setup navigation. veTRUST is the non-transferable voting weight recorded by TrustBonding; the voting adapter exposes that history to governance. MultiVault is listed as a separate core contract.

The lock form uses `VotingEscrow.sol` / `TrustBonding.sol` at core commit `91c1a24` and the sequence in `script/testnet/LockTrust.s.sol`. RPC checks verified that TrustBonding points to the configured wrapped TRUST and MultiVault contracts, the token uses 18 decimals, and locks require at least 14 days and at most 730 days. Unlock dates round down to whole weeks; minimum duration is checked **after** that rounding. The form defaults to 30 days and displays the actual date before any transaction.

For a new lock, enter an amount and duration, then complete each explicit wallet action:

1. Wrap only the amount missing from the wallet's existing wrapped TRUST balance.
2. Approve the entered amount for the configured TrustBonding contract. Existing sufficient allowance skips this step.
3. Create the lock. Each step rechecks configuration, wallet account/network, balances and lock intent, simulates the exact call, and checks estimated gas funds before opening the wallet.

Active locks accept additions at their existing unlock date. Expired or globally unlocked positions can be withdrawn as **wrapped TRUST**, including while deposits are paused. Duration extensions and unwrapping are outside this form's scope. Unsupported smart wallets are rejected unless allowed by the contract. No faucet, gas sponsor or custodial key is introduced; testers need funded wallets.

Confirmed wrapping and approvals remain usable if a later step is rejected. Current balances and allowances determine the next step on return. While this page is open, an unresolved transaction blocks repeat submissions and offers a confirmation retry; successful lock/withdraw confirmation clears the amount, including after a timeout. Transaction links are session-local. No lock receipt is sent to the governance-event importer, which accepts proposal/timelock events only.

New deposits only affect future proposal snapshots. They do not give a new tester voting power on the existing fixtures. Create a subsequent proposal after the test wallets have locked funds. The displayed veTRUST estimate follows the contract's integer division and linear decay; live voting weight remains authoritative.

### Proposals

- Import transaction hashes through RPC, validate configured emitters and ABI events, verify canonical receipt inclusion, and save raw relevant logs with block/transaction provenance.
- Revalidate local records over RPC before showing them as verified evidence. Missing/reverted/noncanonical receipts and malformed records produce recoverable errors.
- Store up to 100 receipts in versioned keys scoped to chain/DAO/plugin. Duplicate imports are idempotent; different tabs do not overwrite a shared receipt array. Remove or clear only this deployment's history.
- Display known proposals with bounded pagination and live state. Details include snapshot voting power, correctly rounded veto threshold, imported activity, raw calldata and supported timelock/proxy upgrade decoding.
- Connect a wallet, switch to the pinned testnet, review and simulate veto/execution, then submit through the wallet. On confirmation, independently save the receipt and refresh chain data. Failed history persistence is reported separately from successful confirmation. Cancelled/replaced calls are not presented as successful governance actions.
- Open **New proposal** (`/proposals/new`) to create a no-action test proposal, add a proposer, or submit up to ten ordered contract calls. The form checks the connected wallet's onchain proposer permission for the exact calldata, reads the minimum veto window, and simulates before requesting a signature. Every action must succeed; native action values come from the DAO at execution. Metadata is an optional existing `ipfs://` or `https://` URI. Combined calldata is limited to 64 KiB to fit local receipt storage.
- Confirmed creation uses the mined `ProposalCreated` event ID, saves its receipt locally, and links to the proposal. A confirmation timeout keeps the transaction hash and offers a confirmation retry instead of another submission. A storage error preserves the success message and proposal link.

### Adding test proposers

The deployed manager wallet has `PROPOSER_PERMISSION`, but it does **not** hold DAO `ROOT_PERMISSION`. The DAO itself holds root permission. Being the deployer does not bypass this arrangement; these permissions were verified through RPC on 2026-12-17. The first proposal used the flow below to add `0x4Ff2D2D253827897210bf1f29713f8389f55C68E` as a second proposer.

Connect an existing proposer, choose **New proposal → Add proposer**, enter the other wallet, and review the proposal. Its single action calls `DAO.grant(plugin, wallet, PROPOSER_PERMISSION_ID)` with zero native value. After the veto window (currently at least 3,600 seconds), open the proposal and execute it if eligible. The recipient can then connect and propose. This grants neither DAO root access nor a timelock scheduling role. Locking TRUST is separate and is needed for voting power; lock before creating the proposal whose snapshot the tester will vote on.

No deployment-to-head scans, indexer, external ABI lookup, metadata download, server-side cache, or pinning endpoint is used by the active application. The old `/api/ipfs` and `/api/pin` handlers have been removed. Unsupported plugin routes do not expose legacy functionality.

## Limits and remaining work

Local history is partial, browser-specific and origin-specific. A second browser or changed hosting origin starts empty. Clearing site data removes it. Keep transaction hashes for recovery. RPC verification establishes current inclusion, not irreversible finality.

The fixture proposal's metadata is a plain-text note, not a URI. The interface shows the onchain reference, linked when it is an `ipfs://` or `https://` URI, and nothing when it is empty. RPC cannot reconstruct documents that were never published. Action bytes and current contract reads remain available.

This slice supports only the supplied testnet deployment. Mainnet/anvil selection, manager/Safe export, rich metadata preparation and publishing, broader ABI decoding, full timelock evidence presentation, public hosting and legacy dependency cleanup remain in the project backlog. The manager EOA here must not be represented as a Safe. Legacy builder code is retained for subsequent reuse but is not routed into this interface.

## Validation

```sh
pnpm --filter dao-ui type-check
pnpm --filter dao-ui lint
pnpm --filter dao-ui test
pnpm --filter dao-ui build
CHECK_GOVERNANCE_RPC=1 pnpm --filter dao-ui exec vitest run src/governance/__tests__/deployment.integration.test.ts
CHECK_GOVERNANCE_RPC=1 pnpm --filter dao-ui exec vitest run src/governance/__tests__/locking.test.ts
```

The live check only reads RPC; it does not sign or broadcast. Unit coverage includes recorded creation/execution receipts, an encoded veto log, foreign emitters, Safe-wrapped log handling, malformed inputs, missing/noncanonical receipts, storage corruption/quota failure, bigint precision, threshold rounding, pinned confirmed reads versus pending eligibility, and nested action decoding.

Results on 2026-11-04: typecheck and lint passed; 253 unit tests passed across 33 files (the opt-in live test is skipped by default); the separate live test passed; production build passed and emitted only static page routes. Static security, logic and CI/history review found no HIGH issues. The identified receipt-save, pagination and replacement-handling issues were corrected; logic fixes were independently rechecked. Existing toolchain warnings about deprecated `next lint`, Browserslist age and workspace build-script configuration remain outside this slice.

Setup follow-up on the same date: 266 unit tests passed, with two live checks skipped by default. The separate locking live check passed against the configured contracts and funded manager account. Typecheck, lint and production build passed, including the static `/setup` route. Static transaction-flow review identified a receipt-retry cleanup issue; it was fixed and independently rechecked. Locking coverage includes exact decimal precision, weekly rounding, native balance reserve, wrap-shortfall/approval progression, exact calldata and spender, failed simulations, identity checks, and withdrawal guards.

Manual UI and wallet review remains user-owned: import fixtures, reload, open the fixture proposal, compare the visible actions, and check wallet veto/execution with the intended test account. Browser QA and signed transactions were not performed during implementation.

For the new form, manually open `/setup`, connect a funded testnet wallet, enter a small amount and 30-day duration, then confirm wrap, approval and lock in sequence. Check the resulting lock and voting power, and use a newly created proposal to test that wallet's veto eligibility. A rejected wallet step should preserve the input and earlier confirmed steps.

Proposal creation follow-up: construction and preflight tests cover exact permission calldata, stale permissions/settings, invalid addresses and wildcard grants, duration/value precision, receipt-size bounds and pending-block simulation. Component tests cover unauthorized/wrong-chain wallets, account changes during preparation, signature rejection, confirmation retries, mismatched/reverted transactions, calldata casing and storage failure after success. A read-only `eth_call` of a no-action proposal succeeded from the manager account. No proposal was broadcast during verification. For manual review, create a test proposal, then follow the Add proposer flow above with a second wallet.

Redeployment follow-up on 2026-12-17: the testnet configuration and fixtures moved to the deployment above. Typecheck and lint passed; 333 unit tests passed across 40 files, with three live checks skipped by default. The three opt-in live checks passed against the new contracts. No transaction was broadcast during verification.
