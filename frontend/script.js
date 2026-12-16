
const API_URL = "http://127.0.0.1:8000";

const root = document.documentElement;
const themeToggle = document.getElementById("themeToggle");
const themeKey = "skilltrail-theme";

// Theme switching
const savedTheme = localStorage.getItem(themeKey) || "light";
root.setAttribute("data-theme", savedTheme);
themeToggle.textContent = savedTheme === "dark" ? "☀" : "☾";

themeToggle.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark"
        ? "light" : "dark";

    root.setAttribute("data-theme", next);
    localStorage.setItem(themeKey, next);
    themeToggle.textContent = next === "dark" ? "☀" : "☾";
});

// Quick actions
document.querySelectorAll(".action-chip").forEach(button => {
    button.addEventListener("click", () => {
        const prompt = button.dataset.prompt;
        if (!prompt) return;

        const goal = document.getElementById("goal");
        goal.value = prompt;
        goal.focus();
    });
});

const form = document.getElementById("roadmapForm");
const goalInput = document.getElementById("goal");
const generateBtn = document.getElementById("generateBtn");
const loading = document.getElementById("loading");
const errorMessage = document.getElementById("errorMessage");
const journey = document.getElementById("journey");
const results = document.getElementById("roadmapResults");

function addText(parent, tag, value, className = "") {
    const element = document.createElement(tag);
    element.textContent = value || "";
    if (className) element.className = className;
    parent.appendChild(element);
    return element;
}

form.addEventListener("submit", async event => {
    event.preventDefault();

    const goal = goalInput.value.trim();
    if (!goal) return;

    generateBtn.disabled = true;
    loading.classList.remove("hidden");
    errorMessage.classList.add("hidden");
    journey.classList.add("hidden");

    try {
        const response = await fetch(`${API_URL}/generate-roadmap`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                goal,
                current_level: document.getElementById("level").value,
                hours_per_week: Number(
                    document.getElementById("hours").value
                )
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Unable to generate roadmap.");
        }

        if (!data.success || !data.roadmap) {
            throw new Error("The AI returned an invalid roadmap.");
        }

        displayRoadmap(data.roadmap);
        journey.classList.remove("hidden");
        journey.scrollIntoView({ behavior: "smooth" });

    } catch (error) {
        errorMessage.textContent = error.message;
        errorMessage.classList.remove("hidden");
    } finally {
        loading.classList.add("hidden");
        generateBtn.disabled = false;
    }
});


function displayRoadmap(roadmap) {
    results.replaceChildren();

    document.getElementById("roadmapTitle").textContent =
        roadmap.goal || "Your Learning Journey";

    document.getElementById("roadmapOverview").textContent =
        roadmap.overview || "";

    document.getElementById("roadmapDuration").textContent =
        roadmap.estimated_duration || "Personalized plan";

    const storageKey = "skilltrail-progress-" +
        (roadmap.goal || "learning").toLowerCase().replace(/\s+/g, "-");

    let completed = JSON.parse(localStorage.getItem(storageKey) || "[]");

    const progressPanel = document.createElement("div");
    progressPanel.className = "progress-panel";

    const progressInfo = document.createElement("div");
    progressInfo.className = "progress-info";

    const progressLabel = addText(progressInfo, "span", "Your learning progress");
    const progressPercent = addText(progressInfo, "span", "0%");

    const track = document.createElement("div");
    track.className = "progress-track";

    const fill = document.createElement("div");
    fill.className = "progress-fill";

    track.appendChild(fill);
    progressPanel.append(progressInfo, track);
    results.appendChild(progressPanel);

    const checkboxes = [];

    function updateProgress() {
        const total = checkboxes.length;
        const done = checkboxes.filter(item => item.checked).length;
        const percent = total ? Math.round(done / total * 100) : 0;

        progressPercent.textContent = `${percent}%`;
        fill.style.width = `${percent}%`;

        localStorage.setItem(
            storageKey,
            JSON.stringify(
                checkboxes
                    .filter(item => item.checked)
                    .map(item => item.dataset.topicId)
            )
        );

        checkboxes.forEach(item => {
            const count = item.closest(".phase-card").querySelector(".phase-count");
            const phaseItems = [
                ...item.closest(".phase-card").querySelectorAll(".topic-check input")
            ];
            const phaseDone = phaseItems.filter(box => box.checked).length;

            count.textContent = `${phaseDone}/${phaseItems.length} topics completed`;
        });
    }

    (roadmap.phases || []).forEach((phase, phaseIndex) => {
        const card = document.createElement("div");
        card.className = "phase-card collapsed";

        const header = document.createElement("div");
        header.className = "phase-header";

        addText(header, "div", phase.phase_number || phaseIndex + 1, "phase-number");

        const toggle = document.createElement("button");
        toggle.className = "phase-toggle";
        toggle.type = "button";

        const heading = document.createElement("div");
        addText(heading, "h3", phase.title);

        const arrow = addText(heading, "span", "⌄", "phase-arrow");
        toggle.append(heading, arrow);

        toggle.addEventListener("click", () => {
            card.classList.toggle("collapsed");
        });

        header.appendChild(toggle);
        addText(header, "span", phase.duration || "", "phase-count");
        card.appendChild(header);

        const content = document.createElement("div");
        content.className = "phase-content";

        addText(content, "p", phase.objective, "objective");

        (phase.topics || []).forEach((topic, topicIndex) => {
            const topicCard = document.createElement("div");
            topicCard.className = "topic-card";

            const title = document.createElement("div");
            title.className = "topic-title";

            addText(title, "h4", topic.name);

            const priority = (topic.priority || "Medium").toLowerCase();
            const validPriority = ["high", "medium", "low"].includes(priority)
                ? priority : "medium";

            addText(
                title,
                "span",
                topic.priority || "Medium",
                `priority ${validPriority}`
            );

            topicCard.appendChild(title);

            const topicId = `${phaseIndex}-${topicIndex}`;

            const checkLabel = document.createElement("label");
            checkLabel.className = "topic-check";

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.dataset.topicId = topicId;
            checkbox.checked = completed.includes(topicId);
            checkbox.addEventListener("change", updateProgress);

            const checkText = document.createElement("span");
            checkText.textContent = "I have completed this topic";

            checkLabel.append(checkbox, checkText);
            topicCard.appendChild(checkLabel);
            checkboxes.push(checkbox);

            addText(topicCard, "p", "Subtopics:");
            const subtopics = document.createElement("ul");

            (topic.subtopics || []).forEach(item => {
                addText(subtopics, "li", item);
            });

            topicCard.appendChild(subtopics);

            addText(topicCard, "p", "Suggested resources:");
            const resources = document.createElement("ul");

            (topic.resource_suggestions || []).forEach(item => {
                addText(resources, "li", item);
            });

            topicCard.appendChild(resources);

            addText(
                topicCard,
                "p",
                "Practice: " + (topic.practice_activity || "Practice this topic."),
                "activity"
            );

            content.appendChild(topicCard);
        });

        card.appendChild(content);
        results.appendChild(card);
    });

    const finalProject = document.createElement("div");
    finalProject.className = "final-project";

    addText(finalProject, "h3", "✦ Final Challenge");
    addText(finalProject, "p",
        roadmap.final_project || "Complete a practical assessment.");

    addText(finalProject, "h3", "Your First Step");
    addText(finalProject, "p",
        roadmap.next_step || "Begin with the first learning phase.");

    results.appendChild(finalProject);
    updateProgress();
}

// Open the dedicated Job Description Interview Preparation page

const interviewPrepBtn = document.getElementById("interviewPrepBtn");

if (interviewPrepBtn) {
    interviewPrepBtn.addEventListener("click", () => {
        window.location.href = "interview.html";
    });
}
