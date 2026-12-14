# Arcade Portal

A static game portal with Drift Boss, Territorial.io, Smash Karts, Bloxd.io, Shell Shockers, Agar.io, and Slither.io. The games are served by their original websites, so players need an internet connection. Smash Karts, Shell Shockers, Agar.io, and Slither.io are launched directly in the current tab because they do not load reliably inside the portal's embedded player. Use the browser's Back button to return.

The Homework Helper runs the SmolLM3 3B model in the browser with WebLLM. It does not use an AI API key or send chat messages to a model server. On first use, the browser downloads about 2 GB of model files from Hugging Face and caches them locally. The helper needs a recent Chrome browser with WebGPU support and enough graphics memory; it may not run on every Chromebook. Its answers can be wrong, so users should check important work.

## Publish with GitHub Pages

1. Create a **public** GitHub repository, for example `arcade-portal`.
2. Upload `index.html` to the repository's top level.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Choose the `main` branch and `/ (root)`, then save.
6. GitHub will show the published website address on the Pages settings screen.

The repository and its source code will be public. The AI model is downloaded separately by each visitor's browser and is not included in this repository.
