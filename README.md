# FinTech Architecture Evaluator

> **Interactive scoring and visualisation tool for evaluating cloud-native fintech architecture.**
>
> Based on: Battula, S.T. (2025). *A Comprehensive Framework for Evaluating the Scalability and Security of Fintech Web Applications in a Cloud-Native Environment.* IJSRCSEIT, 11(2), 1940–1950.

---

## Live Features

| Tab | Description |
|-----|-------------|
| 📊 Architecture Evaluator | Score your system on 12 cloud-native metrics (scalability, security, operational) with radar chart, gauge charts, maturity badge, and AI recommendations |
| ⚖️ Pattern Selector | K8s vs. Serverless comparison matrix + workload-based architecture recommender with confidence score |
| 🔒 Security Framework | Interactive 4-layer security diagram (API Gateway → Secrets Mgmt) + Fig. 1 bar chart from the paper |
| ☁️ Cloud Challenges | Latency management flowchart, multi-tenancy isolation toggles, and regional compliance checklists |

---

## Tech Stack

- **React 18** (functional components + hooks, no class components)
- **Tailwind CSS 3** for all styling
- **Recharts 2** for radar, bar, and gauge charts
- **Vite 5** for development and build tooling
- No backend, no localStorage — all state is in-memory

---

## Getting Started

### Prerequisites

- Node.js 18+ (LTS recommended)
- npm or yarn

### Installation

```bash
# 1. Clone or download the project
git clone https://github.com/<your-username>/fintech-architecture-evaluator.git
cd fintech-architecture-evaluator

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Build for Production

```bash
npm run build
# Output in ./dist — deploy to GitHub Pages, Vercel, Netlify, etc.
```

### Preview Production Build

```bash
npm run preview
```

---

## Deploying to GitHub Pages

1. Install the GitHub Pages plugin:
   ```bash
   npm install -D gh-pages
   ```

2. Add to `package.json` scripts:
   ```json
   "deploy": "gh-pages -d dist"
   ```

3. Add `base` to `vite.config.js`:
   ```js
   base: '/fintech-architecture-evaluator/',
   ```

4. Build and deploy:
   ```bash
   npm run build && npm run deploy
   ```

---

## Project Structure

```
fintech-architecture-evaluator/
├── public/                  # Static assets
├── src/
│   ├── App.jsx              # Main application (single file — all 4 tabs)
│   ├── main.jsx             # React entry point
│   └── index.css            # Tailwind directives + global styles
├── index.html               # HTML shell
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
└── .gitignore
```

---

## Paper Reference

```
Battula, S.T. (2025). A Comprehensive Framework for Evaluating the Scalability
and Security of Fintech Web Applications in a Cloud-Native Environment.
International Journal of Scientific Research in Computer Science, Engineering
and Information Technology (IJSRCSEIT), 11(2), 1940–1950.
```

---

## License

MIT — free to use for academic, research, or commercial purposes with attribution.
