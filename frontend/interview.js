
const API_BASE = "http://127.0.0.1:8000";

// Interview data
let jobAnalysis = null;
let interviewQuestions = [];
let currentQuestionIndex = 0;
let experienceLevel = "Fresher";

// Page elements
const analyzeBtn = document.getElementById("analyzeBtn");
const jobDescription = document.getElementById("jobDescription");
const experienceSelect = document.getElementById("experienceLevel");
const jdLoading = document.getElementById("jdLoading");
const jdError = document.getElementById("jdError");
const analysisResults = document.getElementById("analysisResults");
const startInterviewBtn = document.getElementById("startInterviewBtn");
const mockInterview = document.getElementById("mockInterview");
const questionContainer = document.getElementById("questionContainer");

// Error handling
function showError(message) {
    if (jdError) {
        jdError.textContent = message;
        jdError.classList.remove("hidden");
    }
}

function clearError() {
    if (jdError) {
        jdError.textContent = "";
        jdError.classList.add("hidden");
    }
}

// Safely display text
function addText(parent, tag, value) {
    const element = document.createElement(tag);
    element.textContent = value ?? "";
    parent.appendChild(element);
    return element;
}

// Display analysis lists
function displayList(elementId, items) {
    const container = document.getElementById(elementId);

    if (!container) return;

    container.replaceChildren();

    if (!Array.isArray(items) || items.length === 0) {
        addText(container, "p", "No information available.");
        return;
    }

    const list = document.createElement("ul");

    items.forEach(item => {
        const value = typeof item === "string"
            ? item
            : item.name || item.topic || JSON.stringify(item);

        addText(list, "li", value);
    });

    container.appendChild(list);
}

// STEP 1: Analyze job description
if (analyzeBtn) {
    analyzeBtn.addEventListener("click", async () => {

        clearError();

        const text = jobDescription?.value.trim() || "";

        if (text.length < 30) {
            showError(
                "Please paste a complete job description (at least 30 characters)."
            );
            return;
        }

        experienceLevel = experienceSelect?.value || "Fresher";

        const formData = new FormData();

        formData.append("jd_text", text);
        formData.append("experience_level", experienceLevel);

        analyzeBtn.disabled = true;
        analyzeBtn.textContent = "Analyzing...";

        if (jdLoading) jdLoading.classList.remove("hidden");

        if (analysisResults) {
            analysisResults.classList.add("hidden");
        }

        if (mockInterview) {
            mockInterview.classList.add("hidden");
        }

        try {
            const response = await fetch(
                `${API_BASE}/analyze-job-description`,
                {
                    method: "POST",
                    body: formData
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.detail || "Job description analysis failed."
                );
            }

            jobAnalysis = data.analysis || data;

            if (!jobAnalysis.job_role) {
                throw new Error("The AI returned an incomplete job analysis.");
            }

            showAnalysis(jobAnalysis);

        } catch (error) {
            showError(
                error.message || "Unable to connect to SkillTrail backend."
            );

        } finally {
            analyzeBtn.disabled = false;
            analyzeBtn.innerHTML =
                "<span>✧</span> Analyze Job Description <span>→</span>";

            if (jdLoading) {
                jdLoading.classList.add("hidden");
            }
        }
    });
}

// Display job analysis
function showAnalysis(data) {
    const roleTitle = document.getElementById("jobRoleTitle");
    const overview = document.getElementById("jobOverview");

    if (roleTitle) {
        roleTitle.textContent = data.job_role || "Job Role Analysis";
    }

    if (overview) {
        overview.textContent = data.overview || "Analysis completed.";
    }

    displayList("requiredSkills", data.required_skills);
    displayList("preferredSkills", data.preferred_skills);
    displayList("responsibilities", data.responsibilities);
    displayList("interviewTopics", data.interview_topics);

    if (analysisResults) {
        analysisResults.classList.remove("hidden");

        analysisResults.scrollIntoView({
            behavior: "smooth"
        });
    }
}

// STEP 2: Generate interview questions
if (startInterviewBtn) {
    startInterviewBtn.addEventListener("click", async () => {

        clearError();

        if (!jobAnalysis) {
            showError("Please analyze a job description first.");
            return;
        }

        startInterviewBtn.disabled = true;
        startInterviewBtn.textContent = "Generating Questions...";

        try {
            const response = await fetch(
                `${API_BASE}/generate-interview-questions`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        job_role: jobAnalysis.job_role || "General Role",
                        required_skills: jobAnalysis.required_skills || [],
                        preferred_skills: jobAnalysis.preferred_skills || [],
                        interview_topics: jobAnalysis.interview_topics || [],
                        experience_level: experienceLevel
                    })
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.detail || "Could not generate interview questions."
                );
            }

            interviewQuestions = data.interview?.questions || data.questions || [];
            currentQuestionIndex = 0;

            if (!interviewQuestions.length) {
                throw new Error("No interview questions were generated.");
            }

            if (mockInterview) {
                mockInterview.classList.remove("hidden");

                mockInterview.scrollIntoView({
                    behavior: "smooth"
                });
            }

            showQuestion();

        } catch (error) {
            showError(error.message);

        } finally {
            startInterviewBtn.disabled = false;
            startInterviewBtn.textContent = "Start Mock Interview →";
        }
    });
}

// STEP 3: Display one question at a time
function showQuestion() {
    if (!questionContainer) return;

    questionContainer.replaceChildren();

    if (currentQuestionIndex >= interviewQuestions.length) {
        addText(questionContainer, "h2", "Interview Completed!");

        addText(
            questionContainer,
            "p",
            "You have completed all the generated interview questions."
        );

        return;
    }

    const question = interviewQuestions[currentQuestionIndex];

    addText(
        questionContainer,
        "p",
        `Question ${currentQuestionIndex + 1} of ${interviewQuestions.length}`
    );

    addText(
        questionContainer,
        "h3",
        question.question || "Interview Question"
    );

    addText(
        questionContainer,
        "p",
        `Category: ${question.category || "General"} | Difficulty: ${question.difficulty || "Not specified"}`
    );

    const answerLabel = addText(
        questionContainer,
        "label",
        "Your Answer"
    );

    const answerInput = document.createElement("textarea");

    answerInput.rows = 6;
    answerInput.placeholder = "Type your answer here...";
    answerInput.id = "candidateAnswer";

    answerLabel.appendChild(answerInput);

    const submitButton = document.createElement("button");

    submitButton.type = "button";
    submitButton.textContent = "Submit Answer";

    questionContainer.appendChild(submitButton);

    const feedbackArea = document.createElement("div");

    feedbackArea.id = "answerFeedback";

    questionContainer.appendChild(feedbackArea);

    submitButton.addEventListener("click", () => {
        evaluateAnswer(
            question,
            answerInput.value.trim(),
            submitButton,
            feedbackArea
        );
    });
}

// STEP 4: Evaluate candidate answer
async function evaluateAnswer(
    question,
    answer,
    submitButton,
    feedbackArea
) {
    if (!answer) {
        feedbackArea.textContent = "Please enter your answer first.";
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Evaluating...";

    try {
        const response = await fetch(
            `${API_BASE}/evaluate-interview-answer`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    job_role: jobAnalysis.job_role || "General Role",
                    question: question.question,
                    answer: answer,
                    experience_level: experienceLevel
                })
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.detail || "Answer evaluation failed."
            );
        }

        const evaluation = data.evaluation || data;
        feedbackArea.replaceChildren();

        addText(
            feedbackArea,
            "h3",
            `Score: ${evaluation.score ?? "N/A"}/10`
        );

        addText(
            feedbackArea,
            "h4",
            evaluation.rating || "Your Feedback"
        );

        addText(
            feedbackArea,
            "p",
            evaluation.feedback || ""
        );

        addText(feedbackArea, "h4", "Strengths");

        displayFeedbackList(
            feedbackArea,
            evaluation.strengths
        );

        addText(feedbackArea, "h4", "Areas to Improve");

        displayFeedbackList(
            feedbackArea,
            evaluation.improvements
        );

        addText(feedbackArea, "h4", "Suggested Answer");

        addText(
            feedbackArea,
            "p",
            evaluation.ideal_answer || "No suggested answer available."
        );

        addText(
            feedbackArea,
            "p",
            evaluation.next_step || ""
        );

        const nextButton = document.createElement("button");

        nextButton.type = "button";

        nextButton.textContent =
            currentQuestionIndex === interviewQuestions.length - 1
                ? "Finish Interview"
                : "Next Question";

        feedbackArea.appendChild(nextButton);

        nextButton.addEventListener("click", () => {
            currentQuestionIndex++;
            showQuestion();
        });

    } catch (error) {
        feedbackArea.textContent = error.message;

        submitButton.disabled = false;
        submitButton.textContent = "Submit Answer";
    }
}

// Display answer evaluation lists
function displayFeedbackList(parent, items) {
    if (!Array.isArray(items) || items.length === 0) {
        addText(parent, "p", "No details provided.");
        return;
    }

    const list = document.createElement("ul");

    items.forEach(item => {
        addText(list, "li", item);
    });

    parent.appendChild(list);
}
