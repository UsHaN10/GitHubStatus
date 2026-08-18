# GitPulse - GitHub User Activity & Analytics

GitPulse is a modern, responsive web application built with a Flask backend and a premium glassmorphic frontend. It enables real-time search, analysis, and visualization of any public GitHub user's recent contribution activities.

## Features

- **Live Activity Feed**: Fetches real-time events from the public GitHub API and formats them into a clean, readable stream.
- **Dynamic Visual Analytics**: Displays user stats (repositories, followers, following) and builds interactive charts:
  - **Activity Distribution**: Event frequency grouped by type (using a radial doughnut chart).
  - **Activity Timeline**: Activity frequency over the last few days (using a smooth line chart).
- **Search History**: Stores.Recent queries in `localStorage` for easy re-fetching with toggleable search history pills.
- **Intelligent Cache Layer**: Implements a lightweight in-memory cache on the Flask backend (5-minute TTL) to avoid hitting GitHub's unauthenticated API rate limits.
- **Robust Error Management**: Gracefully handles network outages, API rate limit exhaustions (403), and missing/invalid users (404).

## Folder Structure

```text
GitHub-User-Activity/
│
├── app.py                  # Flask Backend & API Cache Logic
├── requirements.txt        # Backend dependencies
│
├── static/
│   ├── css/
│   │      └── style.css    # Premium CSS Glassmorphic Styling
│   │
│   ├── js/
│   │      └── script.js    # Fetch logic, UI updates, ChartJS bindings
│   │
│   └── images/
│          └── github.png   # GitHub Branding Logo Asset
│
└── templates/
       └── index.html       # Dashboard HTML skeleton
```

## Quick Start / Installation

1. **Clone or copy** the codebase to your local workspace.
2. **Install requirements**:
   ```bash
   pip install -r requirements.txt
   ```
3. **Start the development server**:
   ```bash
   python app.py
   ```
4. **Open your browser** and navigate to:
   ```text
   http://127.0.0.1:5001/
   ```
5. Enter any public GitHub username (e.g. `torvalds` or `octocat`) to query and analyze!
"# GitHubStatus" 
