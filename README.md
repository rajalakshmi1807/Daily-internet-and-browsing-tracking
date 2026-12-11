# LocalSeek — Custom Web Search Engine (Node.js + React)

A minimalist internet-like search engine built with a custom Node.js web crawler, BM25 local inverted index, and a React + Vite search interface.

## Project Structure

- `server/` — Express API, BFS web crawler (`cheerio` + native `fetch`), and persistent BM25 search index (`server/data/index.json`).
- `client/` — Minimalist React search bar, highlighted search results, pagination, and "+ Index a Website" crawler panel.

## Running Locally

1. Start the backend server:
   ```bash
   cd server
   npm install
   npm run dev
   ```
   The API runs on `http://localhost:3001`.

2. Start the React frontend (in a second terminal):
   ```bash
   cd client
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`, click **+ Index a Website** to crawl any URL, and search your indexed pages.
