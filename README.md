![Emergent-Link banner](assets/banner.png)

# Emergent-Link

**Interactive Agent-to-Agent (A2A) neuralese workbench for symbolic compression, semantic accuracy evaluation, and vector memory.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg)](package.json)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](package.json)
[![Vite](https://img.shields.io/badge/Vite-6-646cff.svg)](package.json)
[![Sponsor](https://img.shields.io/badge/Sponsor-Michael%20Rapoport-ea4aaa?logo=githubsponsors)](https://github.com/sponsors/michaelrapoport)

Emergent-Link simulates a bandwidth-constrained multi-agent communication loop where a **Compressor Agent** encodes domain telemetry into compact symbolic strings ("neuralese"), a **Decompressor Agent** reconstructs meaning and action plans, and an **Evaluator** scores semantic accuracy while persisting learned symbols in domain-scoped vector memory.

## What Makes It Different

- **Closed-Loop A2A Compression Pipeline (`services/geminiService.ts`)**: Runs a 4-stage loop (`generateScenario` → `runCompressorAgent` → `runDecompressorAgent` → `evaluateResult`) with previous-round feedback injected into the next compression step.
- **Domain-Scoped Vector Memory (`QdrantVectorStore`)**: Stores symbolic encodings with cosine-similarity recall per domain (`emergent_link_<domain>`) in browser `localStorage` using a Qdrant-compatible REST interface.
- **Live Telemetry, ROI & Vocabulary Views**: Visualizes compression ratio, reconstruction accuracy, and vocabulary growth with `Recharts` (`MetricsChart.tsx`), computes token/cost savings (`ROIPanel.tsx`), and maps symbol vocabularies (`VocabularyGraph.tsx`).
- **Preset Operational Scenarios**: Ships with five scenarios—*Wildfire Drone Rescue*, *ICU Patient Monitoring*, *Covert Reconnaissance*, *Crypto Flash Crash*, and *Offshore Rig Leak*—plus manual input injection.

## Key Capabilities

- **Adaptive Bandwidth Constraints**: Adjusts compression aggressiveness across `HIGH` (WiFi), `MEDIUM` (4G), and `LOW` (Satellite) bandwidth presets.
- **Multi-Domain Support**: Tailors criticality rules for `GENERIC` (General/IoT), `MEDICAL` (Medical Telemetry), `MILITARY` (Tactical Ops), and `FINANCE` (HFT/Finance).
- **Selectable Gemini Models**: Switches between `gemini-2.5-flash`, `gemini-flash-lite-latest`, and `gemini-1.5-flash` via the in-app Settings modal.
- **Session Persistence**: Saves simulation steps (`emergent_link_steps`) and domain vectors (`emergent_link_vectors`) locally across reloads.

## Tech Stack

- **Frontend**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS, Recharts 3.5, Lucide Icons
- **AI**: Google Gemini (`@google/genai`)
- **Vector Memory**: Browser `localStorage` Qdrant-compatible cosine-similarity store

## Quick Start

```bash
npm install
```

Create `.env.local` with your Gemini API key (or configure it inside the app's Settings modal):

```env
GEMINI_API_KEY=your_gemini_api_key
```

Run the Vite development server on port `3000`:

```bash
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Modes & Variants

- **Bandwidth Presets**: `HIGH` (Unrestricted), `MEDIUM` (Limited), `LOW` (Strict satellite compression)
- **Domain Profiles**: `GENERIC`, `MEDICAL`, `MILITARY`, `FINANCE`
- **View Modes**: Toggle between `LIST` step cards and `GRAPH` vocabulary visualization

## Support

- **GitHub Sponsors:** https://github.com/sponsors/michaelrapoport
- **Buy Me a Coffee:** https://www.buymeacoffee.com/michaelrapoport
- **Ko-fi:** https://ko-fi.com/michaelrapoport
- **Crypto:**
  - **USDT:** `TRcCpEQnsUTQWg4axgpqmEkkh99uSP8rdC`
  - **FARTCOIN:** `CEA4ngqYSPNMSK381StNp13g6bioNCHBgATJzQYZNAAa`
  - **USDC:** `CEA4ngqYSPNMSK381StNp13g6bioNCHBgATJzQYZNAAa`
  - **ETC:** `0xdfd9ACEF59E0A7ed2F9911BdEEe59301Fae5e79c`

## Author & License

- **Author:** **Michael Rapoport** — michaelrapoport@gmail.com · https://github.com/michaelrapoport
- **License:** MIT License — see [LICENSE](LICENSE)
