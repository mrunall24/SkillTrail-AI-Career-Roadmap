
import os
import json

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from google import genai

load_dotenv()

APP_NAME = "SkillTrail"
MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
API_KEY = os.getenv("GEMINI_API_KEY")

app = FastAPI(title=APP_NAME)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

client = genai.Client(api_key=API_KEY) if API_KEY else None


# =====================================================
# REQUEST MODELS
# =====================================================

class RoadmapRequest(BaseModel):
    goal: str = Field(min_length=3, max_length=500)
    current_level: str = "Beginner"
    hours_per_week: int = Field(default=10, ge=1, le=60)


class InterviewQuestionRequest(BaseModel):
    job_role: str
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    interview_topics: list[str] = Field(default_factory=list)
    experience_level: str = "Fresher"


class AnswerEvaluationRequest(BaseModel):
    job_role: str
    question: str
    answer: str = Field(min_length=1, max_length=10000)
    experience_level: str = "Fresher"


# =====================================================
# HELPER FUNCTIONS
# =====================================================

def check_gemini():
    if not client:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is not configured."
        )


def generate_json(prompt: str):
    """
    Generate structured JSON using Gemini.
    """

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config={
                "response_mime_type": "application/json"
            }
        )

        if not response.text:
            raise ValueError("Gemini returned an empty response.")

        return json.loads(response.text)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"AI generation failed: {str(e)}"
        )



# =====================================================
# HOME AND HEALTH
# =====================================================

@app.get("/")
def home():
    return {
        "message": "SkillTrail AI Agent is running",
        "status": "active"
    }


@app.get("/health")
def health():
    return {
        "backend": "running",
        "gemini_configured": client is not None,
        "model": MODEL_NAME
    }


# =====================================================
# FEATURE 1: LEARNING ROADMAP
# =====================================================

@app.post("/generate-roadmap")
def generate_roadmap(request: RoadmapRequest):

    check_gemini()

    prompt = f"""
You are SkillTrail, an expert personalized learning
and career mentor.

Create a practical learning roadmap for this user.

Career or skill goal: {request.goal}
Current knowledge level: {request.current_level}
Available study time: {request.hours_per_week} hours per week.

Instructions:
1. Identify the domain and relevant skills.
2. Arrange learning topics in a logical order.
3. Divide the journey into learning phases.
4. Include subtopics under every major topic.
5. Give each topic a priority: High, Medium or Low.
6. Estimate the time required for each phase.
7. Suggest external resource types.
8. Include practical activities appropriate to the domain.
9. Do not assume the user is learning programming.
10. Keep the roadmap realistic and beginner-friendly.

Return ONLY valid JSON in this structure:

{{
  "goal": "User goal",
  "domain": "Identified domain",
  "overview": "Short description",
  "estimated_duration": "Estimated duration",
  "phases": [
    {{
      "phase_number": 1,
      "title": "Phase title",
      "duration": "Estimated time",
      "objective": "What the user will achieve",
      "topics": [
        {{
          "name": "Topic name",
          "subtopics": ["Subtopic 1", "Subtopic 2"],
          "priority": "High",
          "resource_suggestions": [
            "Official documentation",
            "Video tutorials"
          ],
          "practice_activity": "Practical task"
        }}
      ]
    }}
  ],
  "final_project": "A suitable final project or practical assessment",
  "next_step": "What the user should do first"
}}
"""

    result = generate_json(prompt)

    return {
        "success": True,
        "roadmap": result
    }


# =====================================================
# FEATURE 2: JOB DESCRIPTION ANALYZER
# =====================================================

@app.post("/analyze-job-description")
async def analyze_job_description(
    jd_text: str = Form(default=""),
    experience_level: str = Form(default="Fresher")
):

    check_gemini()

    job_description = jd_text.strip()

    if len(job_description) < 30:
        raise HTTPException(
            status_code=400,
            detail="Please paste a job description containing at least 30 characters."
        )

    if len(job_description) > 30000:
        raise HTTPException(
            status_code=400,
            detail="Job description is too long. Maximum 30,000 characters."
        )

    prompt = f"""
You are SkillTrail, an expert job description analyst
and career preparation assistant.

Analyze the following actual job description.

Candidate experience level: {experience_level}

JOB DESCRIPTION:
{job_description}

Instructions:

1. Identify the actual job title and domain.
2. Summarize the role.
3. Extract mandatory skills explicitly mentioned.
4. Extract preferred skills explicitly mentioned.
5. Identify the main job responsibilities.
6. Identify likely interview topics based on the stated requirements.
7. Do not invent qualifications or company requirements.
8. Clearly distinguish explicit requirements from inferred topics.
9. Keep the output useful for interview preparation.

Return ONLY valid JSON in this structure:

{{
    "job_role": "Job title",
    "domain": "Industry or domain",
    "overview": "Short role overview",
    "required_skills": [
        "Mandatory skill 1",
        "Mandatory skill 2"
    ],
    "preferred_skills": [
        "Preferred skill 1"
    ],
    "responsibilities": [
        "Responsibility 1",
        "Responsibility 2"
    ],
    "interview_topics": [
        "Topic 1",
        "Topic 2"
    ],
    "explicit_requirements": [
        "Requirement explicitly stated in the description"
    ],
    "inferred_topics": [
        "Reasonable interview topic inferred from the job requirements"
    ]
}}
"""

    result = generate_json(prompt)

    return {
        "success": True,
        "analysis": result
    }


# =====================================================
# FEATURE 3: GENERATE MOCK INTERVIEW QUESTIONS
# =====================================================

@app.post("/generate-interview-questions")
def generate_interview_questions(
    request: InterviewQuestionRequest
):

    check_gemini()

    prompt = f"""
You are SkillTrail's professional AI interview coach.

Generate a personalized mock interview for this candidate.

Job role: {request.job_role}
Experience level: {request.experience_level}

Required skills:
{json.dumps(request.required_skills)}

Preferred skills:
{json.dumps(request.preferred_skills)}

Interview topics:
{json.dumps(request.interview_topics)}

Instructions:

1. Generate 10 relevant questions.
2. Include technical or domain-specific questions.
3. Include HR and behavioral questions.
4. Include practical and scenario-based questions.
5. Match the difficulty to the candidate's experience.
6. Base questions on the supplied job requirements.
7. Do not assume programming knowledge unless relevant.
8. Keep questions clear and realistic.
9. Provide a short evaluation guideline for each question.
10. Do not provide the model answer before the candidate responds.

Return ONLY valid JSON:

{{
    "job_role": "Job title",
    "total_questions": 10,
    "questions": [
        {{
            "question_number": 1,
            "category": "Technical",
            "difficulty": "Medium",
            "question": "Interview question",
            "evaluation_criteria": [
                "What a good answer should cover"
            ]
        }}
    ]
}}
"""

    result = generate_json(prompt)

    return {
        "success": True,
        "interview": result
    }


# =====================================================
# FEATURE 4: ANSWER EVALUATION
# =====================================================

@app.post("/evaluate-interview-answer")
def evaluate_interview_answer(
    request: AnswerEvaluationRequest
):

    check_gemini()

    prompt = f"""
You are SkillTrail's AI interview evaluator.

Evaluate the candidate's answer fairly and constructively.

Job role: {request.job_role}
Experience level: {request.experience_level}

INTERVIEW QUESTION:
{request.question}

CANDIDATE ANSWER:
{request.answer}

Instructions:

1. Evaluate relevance to the question.
2. Check accuracy and understanding.
3. Evaluate clarity and structure.
4. Consider the candidate's experience level.
5. Give a score from 0 to 10.
6. Explain what was good.
7. Identify missing points.
8. Suggest specific improvements.
9. Provide a sample improved answer.
10. Never give full marks without sufficient evidence.
11. Do not penalize a candidate for not mentioning
    concepts that are irrelevant to the question.

Return ONLY valid JSON:

{{
    "score": 7,
    "rating": "Good",
    "strengths": [
        "Strength 1",
        "Strength 2"
    ],
    "improvements": [
        "Improvement 1",
        "Improvement 2"
    ],
    "feedback": "Overall feedback",
    "ideal_answer": "An example of a stronger answer",
    "next_step": "Recommended practice activity"
}}
"""

    result = generate_json(prompt)

    return {
        "success": True,
        "evaluation": result
    }
