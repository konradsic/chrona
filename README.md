![Homepage Screenshot](images/webpage_screenshot.png)

# Chrona
Chrona is a tool that lets you **export your WakaTime coding data** (via email reports) and display it on a **beautiful interactive dashboard** - no paid subscription required.

I built Chrona out of frustration with the fact that WakaTime hides long-term historical data behind a paywall (I know, they have to somehow make profit). Their dashboard also lacks some important data measures, such as consistency, focus (on a single project/language), category balance (comparing coding vs debugging vs writing docs, etc.).
While browsing my email, I realized that I could just export my WakaTime summary emails, parse them, and reconstruct my **weekly data** - from total coding hours to editors, languages and more.

Chrona isn't fine-grained down to individual days, but it gives you a **clear, long-term view of your coding habits**

---

## Project structure
```
chrona/
   |-- exporter/ # Python Gmail exporter+parser
   |-- chrona-app/ # Frontend dashboard (Next.js)
```

## Extracting and hosting locally
To export, parse and view your data in the dashboard, first clone the repo:
```bash
git clone https://github.com/konradsic/chrona
cd chrona
```

## Exporting data (Python exporter)

The `exporter` folder contains a script that connects to Gmail, fetches your WakaTime weekly summary emails, and extracts structured JSON data for the dashboard.

### 1. Setup
```bash
cd exporter
pip install -r requirements.txt
```

### 2. Gmail API Credentials
You'll need a `credentials.json` file to authenticate with the Gmail API. Follow [this example](https://developers.google.com/workspace/gmail/api/quickstart/python) up to the step where you download the desired file.

The first time you run the exporter, it will prompt you to log in with your Google account and store a `token.json` for future use.

If you get an error like "The developer hasn't given you access to this app", go to [the audience page](https://console.cloud.google.com/auth/audience), scroll down to "Test users", then click on "Add users". Follow the instructions and after that you should be able to authenticate the exporter with your Gmail account properly.

### 3. Run the exporter
```bash
python3 main.py
```

This will generate a `wakatime_data.json` file with all your weekly WakaTime summaries.

## Frontend dashboard (Chrona app)
The `chrona-app` contains the dashboard frontend, built with modern web tools

### 1. Setup
Install [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm). After that, install `pnpm` using
```bash
npm i -g pnpm
```

Go to the `chrona-app` folder from the root of the project and install dependencies
```bash
pnpm install
```

### 2. Development
Start the dev server:
```bash
pnpm dev
```

The page will be available on [http://localhost:3000](http://localhost:3000)

### 3. Production build
Build and run a production-optimized version:
```bash
pnpm build
pnpm start
```

On the main page, import your `wakatime_data.json` and navigate to the dashboard page.

## Features
* Visualize **weekly coding hours** alongside weekly average and a trendline
* Breakdown by **editors and languages used**
* Historical view **without any subscriptions needed**
* Clean dashboard UI

> [!NOTE]
> Data is **weekly granularity** (from WakaTime summary emails), not precise dailyt stats.
> Currently supports only Gmail as the data source

