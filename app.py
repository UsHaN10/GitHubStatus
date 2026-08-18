import time
from flask import Flask, jsonify, render_template
import requests

app = Flask(__name__)

# Simple in-memory cache: {username: {"expires_at": timestamp, "data": data}}
CACHE_TTL = 300 # 5 minutes
cache = {}

def get_cached_data(username):
    username_lower = username.lower().strip()
    if username_lower in cache:
        cached = cache[username_lower]
        if time.time() < cached["expires_at"]:
            return cached["data"]
        else:
            # Clean up expired entry
            del cache[username_lower]
    return None

def set_cached_data(username, data):
    username_lower = username.lower().strip()
    cache[username_lower] = {
        "expires_at": time.time() + CACHE_TTL,
        "data": data
    }

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/activity/<username>")
def get_activity(username):
    username = username.strip()
    if not username:
        return jsonify({"error": "Username cannot be empty"}), 400

    # Check cache
    cached_response = get_cached_data(username)
    if cached_response:
        return jsonify(cached_response)

    # Fetch User Profile
    profile_url = f"https://api.github.com/users/{username}"
    # Fetch Events
    events_url = f"https://api.github.com/users/{username}/events/public"

    headers = {
        "Accept": "application/vnd.github.v3+json",
        "User-Agent": "GitHub-User-Activity-App"
    }

    try:
        # Check profile first
        profile_res = requests.get(profile_url, headers=headers, timeout=10)
        
        if profile_res.status_code == 404:
            return jsonify({"error": f"GitHub user '{username}' not found"}), 404
        elif profile_res.status_code == 403:
            return jsonify({"error": "GitHub API rate limit exceeded. Please try again later."}), 403
        elif profile_res.status_code != 200:
            return jsonify({"error": f"Failed to load user profile (GitHub API error {profile_res.status_code})"}), profile_res.status_code

        profile_data = profile_res.json()

        # Fetch events
        events_res = requests.get(events_url, headers=headers, timeout=10)
        events_data = []
        if events_res.status_code == 200:
            events_data = events_res.json()
        elif events_res.status_code == 403:
            # Return profile but warn about events rate-limiting
            pass
        
        # Process and structure events
        processed_events = []
        event_counts = {}
        repo_counts = {}
        daily_counts = {}

        # Limit to last 30 events for detailed log, count all returned events (up to 30 or 100 depending on github response)
        for event in events_data:
            e_type = event.get("type", "UnknownEvent")
            repo_name = event.get("repo", {}).get("name", "Unknown Repo")
            created_at = event.get("created_at", "")
            
            # 1. Broad event counts
            event_counts[e_type] = event_counts.get(e_type, 0) + 1
            
            # 2. Repo contribution/activity counts
            repo_counts[repo_name] = repo_counts.get(repo_name, 0) + 1
            
            # 3. Daily activity grouping (YYYY-MM-DD)
            if created_at:
                date_str = created_at.split("T")[0]
                daily_counts[date_str] = daily_counts.get(date_str, 0) + 1

            # Build readable details for details log
            action_desc = ""
            payload = event.get("payload", {})
            
            if e_type == "PushEvent":
                commits_count = len(payload.get("commits", []))
                action_desc = f"Pushed {commits_count} commit(s)"
            elif e_type == "CreateEvent":
                ref_type = payload.get("ref_type", "repository")
                ref = payload.get("ref", "")
                action_desc = f"Created {ref_type} {f'({ref})' if ref else ''}"
            elif e_type == "PullRequestEvent":
                action = payload.get("action", "opened")
                pr_number = payload.get("number", "")
                action_desc = f"{action.capitalize()} pull request #{pr_number}"
            elif e_type == "IssuesEvent":
                action = payload.get("action", "opened")
                issue_number = payload.get("issue", {}).get("number", "")
                action_desc = f"{action.capitalize()} issue #{issue_number}"
            elif e_type == "IssueCommentEvent":
                action = payload.get("action", "created")
                action_desc = f"{action.capitalize()} comment on issue"
            elif e_type == "WatchEvent":
                action_desc = "Starred repository"
            elif e_type == "ForkEvent":
                action_desc = "Forked repository"
            elif e_type == "DeleteEvent":
                ref_type = payload.get("ref_type", "")
                ref = payload.get("ref", "")
                action_desc = f"Deleted {ref_type} {f'({ref})' if ref else ''}"
            elif e_type == "ReleaseEvent":
                action_desc = "Published a release"
            else:
                # Fallback, parse event type visually
                action_desc = e_type.replace("Event", " Action")

            processed_events.append({
                "type": e_type,
                "repo": repo_name,
                "created_at": created_at,
                "description": action_desc,
                "id": event.get("id", "")
            })

        # Format analytics for visualization
        sorted_repos = [{"repo": r, "count": c} for r, c in repo_counts.items()]
        sorted_repos.sort(key=lambda x: x["count"], reverse=True)

        sorted_daily = [{"date": d, "count": c} for d, c in daily_counts.items()]
        sorted_daily.sort(key=lambda x: x["date"])

        analytics = {
            "event_counts": event_counts,
            "repo_activity": sorted_repos[:5],  # top 5 active repos
            "daily_activity": sorted_daily
        }

        # Structure complete payload
        result = {
            "profile": {
                "username": profile_data.get("login"),
                "name": profile_data.get("name") or profile_data.get("login"),
                "avatar_url": profile_data.get("avatar_url"),
                "html_url": profile_data.get("html_url"),
                "bio": profile_data.get("bio"),
                "company": profile_data.get("company"),
                "blog": profile_data.get("blog"),
                "location": profile_data.get("location"),
                "public_repos": profile_data.get("public_repos", 0),
                "followers": profile_data.get("followers", 0),
                "following": profile_data.get("following", 0),
                "created_at": profile_data.get("created_at")
            },
            "events": processed_events[:20],  # Return up to 20 recent events for UI presentation
            "analytics": analytics
        }

        # Save to cache
        set_cached_data(username, result)
        return jsonify(result)

    except requests.exceptions.RequestException as e:
        return jsonify({"error": "Failed to connect to GitHub. Please check your network connection."}), 500

if __name__ == "__main__":
    app.run(debug=True, host='0.0.0.0', port=5001)