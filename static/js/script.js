// GitPulse Dashboard Logic

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const searchForm = document.getElementById('search-form');
    const usernameInput = document.getElementById('username-input');
    const loadingState = document.getElementById('loading-state');
    const dashboard = document.getElementById('dashboard');
    const welcomeScreen = document.getElementById('welcome-screen');
    const backBtnContainer = document.getElementById('back-btn-container');
    const backBtn = document.getElementById('back-btn');

    // Alerts
    const errorAlert = document.getElementById('error-alert');
    const errorMessage = document.getElementById('error-message');
    const closeAlertBtn = document.getElementById('close-alert-btn');

    // Profile Elements
    const userAvatar = document.getElementById('user-avatar');
    const userGithubLink = document.getElementById('user-github-link');
    const userFullname = document.getElementById('user-fullname');
    const userUsername = document.getElementById('user-username');
    const userBio = document.getElementById('user-bio');
    const userLocation = document.getElementById('user-location');
    const userCompany = document.getElementById('user-company');
    const userBlog = document.getElementById('user-blog');
    const userJoined = document.getElementById('user-joined');

    // Metarows
    const metaLocationRow = document.getElementById('meta-location-row');
    const metaCompanyRow = document.getElementById('meta-company-row');
    const metaBlogRow = document.getElementById('meta-blog-row');

    // Stats Elements
    const statRepos = document.getElementById('stat-repos');
    const statFollowers = document.getElementById('stat-followers');
    const statFollowing = document.getElementById('stat-following');

    // Analytics lists
    const repoList = document.getElementById('repo-list');
    const noReposState = document.getElementById('no-repos-state');
    const activityFeed = document.getElementById('activity-feed');
    const noEventsState = document.getElementById('no-events-state');
    const activityFilter = document.getElementById('activity-filter');

    // History Elements
    const historyContainer = document.getElementById('search-history-container');
    const historyPills = document.getElementById('history-pills');
    const clearHistoryBtn = document.getElementById('clear-history-btn');

    // Global variables for caching current results state
    let cachedEvents = [];
    let distributionChart = null;
    let timelineChart = null;

    // 1. Initialize & Page Setup
    loadSearchHistory();

    // 2. Event Listeners
    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = usernameInput.value.trim();
        if (username) {
            fetchUserActivity(username);
        }
    });

    closeAlertBtn.addEventListener('click', () => {
        errorAlert.style.display = 'none';
    });

    clearHistoryBtn.addEventListener('click', () => {
        localStorage.removeItem('gitpulse_history');
        renderHistoryPills([]);
    });

    activityFilter.addEventListener('change', () => {
        renderEvents(cachedEvents, activityFilter.value);
    });

    backBtn.addEventListener('click', () => {
        dashboard.style.display = 'none';
        backBtnContainer.style.display = 'none';
        welcomeScreen.style.display = 'block';
        usernameInput.value = '';
        errorAlert.style.display = 'none';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Suggestions click delegation
    document.querySelectorAll('.suggestion-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            const username = pill.getAttribute('data-username');
            usernameInput.value = username;
            fetchUserActivity(username);
        });
    });

    // 3. Main Data Fetching Function
    async function fetchUserActivity(username) {
        showLoading();
        hideError();

        try {
            const response = await fetch(`/api/activity/${encodeURIComponent(username)}`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to retrieve data');
            }

            // Success: update cache, page, history
            cachedEvents = data.events;

            // Build UI
            renderProfile(data.profile);
            renderRepos(data.analytics.repo_activity);
            renderEvents(data.events, 'all');

            // Reset filter dropdown to Default
            activityFilter.value = 'all';

            // Build Analytics Charts
            buildVisualizations(data.analytics);

            // Save search to history list
            saveToHistory(data.profile.username);

            // Transition visible states
            hideLoading();
            welcomeScreen.style.display = 'none';
            backBtnContainer.style.display = 'flex';
            dashboard.style.display = 'grid';

            // Smooth scroll to dashboard card
            dashboard.scrollIntoView({ behavior: 'smooth' });

        } catch (error) {
            hideLoading();
            showError(error.message);
            dashboard.style.display = 'none';
            welcomeScreen.style.display = 'block';
        }
    }

    // 4. Populate Profile Card
    function renderProfile(profile) {
        userAvatar.src = profile.avatar_url;
        userGithubLink.href = profile.html_url;
        userFullname.textContent = profile.name;
        userUsername.textContent = `@${profile.username}`;

        userBio.textContent = profile.bio || "No biography provided by user.";

        // Joined date processing
        if (profile.created_at) {
            const d = new Date(profile.created_at);
            const options = { year: 'numeric', month: 'short', day: 'numeric' };
            userJoined.textContent = d.toLocaleDateString('en-US', options);
        } else {
            userJoined.textContent = "Unknown Date";
        }

        // Location Check
        if (profile.location) {
            userLocation.textContent = profile.location;
            metaLocationRow.style.display = 'flex';
        } else {
            metaLocationRow.style.display = 'none';
        }

        // Company Check
        if (profile.company) {
            userCompany.textContent = profile.company;
            metaCompanyRow.style.display = 'flex';
        } else {
            metaCompanyRow.style.display = 'none';
        }

        // Blog / URL Check
        if (profile.blog) {
            let blogUrl = profile.blog;
            if (!/^https?:\/\//i.test(blogUrl)) {
                blogUrl = 'https://' + blogUrl;
            }
            userBlog.href = blogUrl;
            // truncate display text if too long
            userBlog.textContent = profile.blog.length > 25 ? profile.blog.substring(0, 22) + '...' : profile.blog;
            metaBlogRow.style.display = 'flex';
        } else {
            metaBlogRow.style.display = 'none';
        }

        // Stats Values Animation / Set
        animateStatNumber(statRepos, profile.public_repos);
        animateStatNumber(statFollowers, profile.followers);
        animateStatNumber(statFollowing, profile.following);
    }

    // Counter animation for numbers
    function animateStatNumber(element, target) {
        let current = 0;
        const duration = 800; // ms
        const stepTime = 15;
        const stepVal = Math.ceil(target / (duration / stepTime)) || 1;

        element.textContent = '0';

        if (target === 0) return;

        const timer = setInterval(() => {
            current += stepVal;
            if (current >= target) {
                element.textContent = target.toLocaleString();
                clearInterval(timer);
            } else {
                element.textContent = current.toLocaleString();
            }
        }, stepTime);
    }

    // 5. Populate Active Repos
    function renderRepos(repoActivity) {
        repoList.innerHTML = '';

        if (!repoActivity || repoActivity.length === 0) {
            noReposState.style.display = 'block';
            return;
        }

        noReposState.style.display = 'none';

        repoActivity.forEach(item => {
            const li = document.createElement('li');
            li.className = 'repo-item';

            const repoUrl = `https://github.com/${item.repo}`;

            li.innerHTML = `
                <div class="repo-details">
                    <a href="${repoUrl}" target="_blank" class="repo-name">${item.repo.split('/')[1]}</a>
                    <span class="repo-sub">${item.repo.split('/')[0]}</span>
                </div>
                <div class="repo-actions-count" title="Recent activity count on this repository">
                    ${item.count} events
                </div>
            `;
            repoList.appendChild(li);
        });
    }

    // 6. Populate Activity Feed with Filter
    function renderEvents(events, filterVal) {
        activityFeed.innerHTML = '';

        if (!events || events.length === 0) {
            noEventsState.style.display = 'block';
            return;
        }

        const filteredEvents = events.filter(e => {
            if (filterVal === 'all') return true;
            return e.type === filterVal;
        });

        if (filteredEvents.length === 0) {
            noEventsState.style.display = 'block';
            return;
        }

        noEventsState.style.display = 'none';

        filteredEvents.forEach(e => {
            const li = document.createElement('li');
            li.className = 'feed-item fade-in';

            // Get Icon and Event Class based on type
            let iconCode = '';
            let eventClass = '';
            let titleAction = '';

            switch (e.type) {
                case 'PushEvent':
                    iconCode = '<i class="fa-solid fa-code-commit"></i>';
                    eventClass = 'event-push';
                    titleAction = e.description; // e.g. "Pushed 2 commit(s)"
                    break;
                case 'PullRequestEvent':
                    iconCode = '<i class="fa-solid fa-code-pull-request"></i>';
                    eventClass = 'event-pr';
                    titleAction = e.description;
                    break;
                case 'IssuesEvent':
                case 'IssueCommentEvent':
                    iconCode = e.type === 'IssuesEvent' ? '<i class="fa-solid fa-circle-dot"></i>' : '<i class="fa-solid fa-comment-dots"></i>';
                    eventClass = 'event-issue';
                    titleAction = e.description;
                    break;
                case 'WatchEvent':
                    iconCode = '<i class="fa-solid fa-star"></i>';
                    eventClass = 'event-watch';
                    titleAction = e.description;
                    break;
                case 'CreateEvent':
                    iconCode = '<i class="fa-solid fa-plus"></i>';
                    eventClass = 'event-create';
                    titleAction = e.description;
                    break;
                default:
                    iconCode = '<i class="fa-solid fa-circle-notch"></i>';
                    eventClass = 'event-other';
                    titleAction = e.description;
                    break;
            }

            // Parse Date
            let dateDesc = '';
            if (e.created_at) {
                const dateVal = new Date(e.created_at);
                const now = new Date();
                const diffTime = Math.abs(now - dateVal);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                if (diffDays <= 1) {
                    const hours = Math.floor(diffTime / (1000 * 60 * 60));
                    dateDesc = hours <= 1 ? `${Math.floor(diffTime / (1000 * 60))} mins ago` : `${hours} hours ago`;
                } else {
                    dateDesc = dateVal.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                }
            }

            const repoUrl = `https://github.com/${e.repo}`;

            li.innerHTML = `
                <div class="feed-icon-wrapper ${eventClass}">
                    ${iconCode}
                </div>
                <div class="feed-content">
                    <span class="feed-title">
                        ${titleAction} on <a href="${repoUrl}" target="_blank">${e.repo}</a>
                    </span>
                    <span class="feed-date">${dateDesc}</span>
                </div>
            `;

            activityFeed.appendChild(li);
        });
    }

    // 7. Render Charts
    function buildVisualizations(analytics) {
        destroyCharts();

        // --- 7a. Doughnut Chart / Activity Distribution ---
        const distCtx = document.getElementById('event-distribution-chart').getContext('2d');
        const eventLabels = Object.keys(analytics.event_counts);
        const eventData = Object.values(analytics.event_counts);

        // Define Glassmorphism color arrays
        const backgroundColors = [
            'rgba(0, 255, 136, 0.4)', // Success Teal/Green
            'rgba(0, 136, 255, 0.4)', // Pull Request/Blue
            'rgba(138, 43, 226, 0.4)', // Commits/Create/Purple
            'rgba(255, 215, 0, 0.4)', // Star/Watch/Yellow
            'rgba(255, 62, 62, 0.4)', // Issues/Red
            'rgba(139, 155, 180, 0.4)'  // Other/Muted
        ];

        const borderColors = [
            'rgb(0, 255, 136)',
            'rgb(0, 136, 255)',
            'rgb(138, 43, 226)',
            'rgb(255, 215, 0)',
            'rgb(255, 62, 62)',
            'rgb(139, 155, 180)'
        ];

        // Match custom clean names
        const cleanLabels = eventLabels.map(l => l.replace('Event', ''));

        if (eventData.length === 0) {
            // Draw empty placeholder inside chart canvas if no data
            cleanLabels.push('No Events');
            eventData.push(1);
            backgroundColors.push('rgba(255, 255, 255, 0.05)');
            borderColors.push('rgba(255,255,255,0.1)');
        }

        distributionChart = new Chart(distCtx, {
            type: 'doughnut',
            data: {
                labels: cleanLabels,
                datasets: [{
                    data: eventData,
                    backgroundColor: backgroundColors.slice(0, eventData.length),
                    borderColor: borderColors.slice(0, eventData.length),
                    borderWidth: 1.5,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            color: '#8b9bb4',
                            font: { family: 'Inter', size: 11 },
                            padding: 12
                        }
                    },
                    tooltip: {
                        backgroundColor: '#121420',
                        titleColor: '#ffffff',
                        bodyColor: '#8b9bb4',
                        borderColor: 'rgba(255,255,255,0.08)',
                        borderWidth: 1
                    }
                },
                cutout: '65%'
            }
        });

        // --- 7b. Line Chart / Activity Timeline ---
        const timelineCtx = document.getElementById('activity-timeline-chart').getContext('2d');
        const dailyLabels = analytics.daily_activity.map(d => {
            const dateObj = new Date(d.date);
            return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });
        const dailyData = analytics.daily_activity.map(d => d.count);

        // Gradient configuration
        const neonGradient = timelineCtx.createLinearGradient(0, 0, 0, 200);
        neonGradient.addColorStop(0, 'rgba(5, 243, 255, 0.25)');
        neonGradient.addColorStop(1, 'rgba(5, 243, 255, 0.0)');

        timelineChart = new Chart(timelineCtx, {
            type: 'line',
            data: {
                labels: dailyLabels.length > 0 ? dailyLabels : ['No Activity'],
                datasets: [{
                    label: 'Contributions',
                    data: dailyData.length > 0 ? dailyData : [0],
                    backgroundColor: neonGradient,
                    borderColor: '#05f3ff',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#05f3ff',
                    pointBorderColor: '#08090f',
                    pointBorderWidth: 1.5,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: '#121420',
                        titleColor: '#ffffff',
                        bodyColor: '#8b9bb4',
                        borderColor: 'rgba(255,255,255,0.08)',
                        borderWidth: 1
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: '#8b9bb4', font: { family: 'Inter', size: 10 } }
                    },
                    y: {
                        grid: { color: 'rgba(255, 255, 255, 0.04)' },
                        ticks: {
                            color: '#8b9bb4',
                            font: { family: 'Inter', size: 10 },
                            stepSize: 1,
                            precision: 0
                        },
                        beginAtZero: true
                    }
                }
            }
        });
    }

    function destroyCharts() {
        if (distributionChart) {
            distributionChart.destroy();
            distributionChart = null;
        }
        if (timelineChart) {
            timelineChart.destroy();
            timelineChart = null;
        }
    }

    // 8. Search History Logic
    function saveToHistory(username) {
        let history = JSON.parse(localStorage.getItem('gitpulse_history')) || [];

        // Remove duplicate if exists
        history = history.filter(u => u.toLowerCase() !== username.toLowerCase());

        // Prepend new search
        history.unshift(username);

        // Limit to 6 items
        if (history.length > 6) {
            history.pop();
        }

        localStorage.setItem('gitpulse_history', JSON.stringify(history));
        renderHistoryPills(history);
    }

    function loadSearchHistory() {
        const history = JSON.parse(localStorage.getItem('gitpulse_history')) || [];
        renderHistoryPills(history);
    }

    function renderHistoryPills(history) {
        historyPills.innerHTML = '';

        if (history.length === 0) {
            historyContainer.style.display = 'none';
            return;
        }

        historyContainer.style.display = 'flex';

        history.forEach(username => {
            const pill = document.createElement('span');
            pill.className = 'history-pill';
            pill.innerHTML = `
                <span>${username}</span>
                <i class="fa-solid fa-xmark remove-history-btn" data-username="${username}"></i>
            `;

            // Click to search
            pill.addEventListener('click', (e) => {
                if (e.target.classList.contains('remove-history-btn')) {
                    e.stopPropagation();
                    removeIndividualHistory(e.target.getAttribute('data-username'));
                } else {
                    usernameInput.value = username;
                    fetchUserActivity(username);
                }
            });

            historyPills.appendChild(pill);
        });
    }

    function removeIndividualHistory(username) {
        let history = JSON.parse(localStorage.getItem('gitpulse_history')) || [];
        history = history.filter(u => u.toLowerCase() !== username.toLowerCase());
        localStorage.setItem('gitpulse_history', JSON.stringify(history));
        renderHistoryPills(history);
    }

    // 9. Alert Helper functions
    function showError(msg) {
        errorMessage.textContent = msg;
        errorAlert.style.display = 'flex';
        // Auto scroll to error alert
        errorAlert.scrollIntoView({ behavior: 'smooth' });
    }

    function hideError() {
        errorAlert.style.display = 'none';
    }

    function showLoading() {
        loadingState.style.display = 'flex';
        welcomeScreen.style.display = 'none';
        backBtnContainer.style.display = 'none';
        dashboard.style.display = 'none';
    }

    function hideLoading() {
        loadingState.style.display = 'none';
    }
});
