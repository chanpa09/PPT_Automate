import os
import tempfile
import logging
from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List

# === 핵심: 이제 직접 엔진을 import 합니다 ===
from src.build_ppt import build_presentation_from_dict, validate_ppt_design

# Phase 4: 기본 구조화 로깅
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("ppt_automate")

app = FastAPI(title="PPT Automate API Server")

# Allow requests from Vite frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 프로덕션에서는 프론트엔드 URL로 제한 권장
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================
# Pydantic Models (프론트엔드와 동일)
# =========================
class SlideInput(BaseModel):
    id: str
    archetype: str
    title: str
    content: str
    image_path: str | None = None   # Phase 3: 이미지 지원


class GenerateRequest(BaseModel):
    slides: List[SlideInput]
    theme_mode: str = "light"       # Phase 3: Light / Dark


class EnhanceRequest(BaseModel):
    text: str
    tone: str = "보고서 (명확한 개조식)"


def cleanup_file(path: str):
    """생성된 PPTX 파일 정리"""
    if os.path.exists(path):
        try:
            os.remove(path)
        except Exception:
            pass


def split_columns(raw_points: list[str], column_count: int) -> list[dict]:
    if not raw_points:
        return []

    chunk_size = max(1, (len(raw_points) + column_count - 1) // column_count)
    columns = []
    for idx in range(column_count):
        chunk = raw_points[idx * chunk_size:(idx + 1) * chunk_size]
        if chunk:
            columns.append({"title": chunk[0], "content": chunk[1:]})
    return columns


def parse_chart(raw_points: list[str]) -> dict | None:
    if len(raw_points) < 2:
        return None

    categories = [c.strip() for c in raw_points[0].split(",") if c.strip()]
    series = []
    for line in raw_points[1:]:
        parts = [p.strip() for p in line.split(",")]
        if len(parts) < 2 or not parts[0]:
            continue

        values = []
        for value in parts[1:]:
            try:
                values.append(float(value))
            except ValueError:
                values.append(0)

        if categories:
            values = values[:len(categories)]
            if len(values) < len(categories):
                values.extend([0] * (len(categories) - len(values)))

        series.append({"name": parts[0], "values": values})

    if not categories or not series:
        return None

    return {"type": "COLUMN", "categories": categories, "series": series}


def parse_positioning_points(raw_points: list[str]) -> list[dict]:
    points = []
    for line in raw_points:
        parts = [p.strip() for p in line.split(",")]
        if len(parts) < 3 or not parts[0]:
            continue
        try:
            x = max(-100, min(100, float(parts[1])))
            y = max(-100, min(100, float(parts[2])))
        except ValueError:
            continue

        point = {"label": parts[0], "x": x, "y": y}
        if len(parts) >= 4:
            point["is_us"] = parts[3].lower() in ["true", "1", "yes", "y", "우리회사", "자사"]
        points.append(point)
    return points


def convert_frontend_to_design(slides: List[SlideInput]) -> dict:
    """
    프론트엔드의 단순한 SlideInput 리스트를
    build_ppt.py + 스키마가 이해할 수 있는 올바른 형식으로 변환합니다.
    """
    design = {"slides": []}

    for slide in slides:
        # content 문자열을 줄 단위로 분리
        raw_points = [p.strip() for p in slide.content.split("\n") if p.strip()]

        slide_node: dict = {
            "archetype": slide.archetype,
            "title": slide.title or "Untitled",
        }

        # === 기본 아키타입 ===
        if slide.archetype in ["Cover", "Closing", "TitleBody", "TextAndImage", "CoverWithImage"]:
            if raw_points:
                slide_node["content"] = raw_points
            # subtitle 지원 (첫 줄을 subtitle로 쓰는 간단 규칙)
            if slide.archetype in ["Cover", "Closing"] and len(raw_points) > 0:
                slide_node["subtitle"] = raw_points[0]
                if len(raw_points) > 1:
                    slide_node["content"] = raw_points[1:]

        # === 복잡 아키타입 (Phase 1 기준으로 최소한으로 매핑) ===
        elif slide.archetype == "TwoColumn" or slide.archetype == "ThreeColumn":
            column_count = 2 if slide.archetype == "TwoColumn" else 3
            slide_node["columns"] = split_columns(raw_points, column_count)

        elif slide.archetype == "BeforeAfter":
            # Before / After를 2개의 블록으로 분리 (--- 로 구분하거나 절반 나누기)
            mid = len(raw_points) // 2 or 1
            slide_node["before"] = {"title": "Before", "content": raw_points[:mid]}
            slide_node["after"] = {"title": "After", "content": raw_points[mid:]}

        elif slide.archetype == "StepFlow":
            slide_node["steps"] = [{"title": p, "description": ""} for p in raw_points[:4]]

        elif slide.archetype == "Timeline":
            slide_node["milestones"] = [
                {"year": str(2024 + i), "title": p, "description": ""}
                for i, p in enumerate(raw_points[:5])
            ]

        elif slide.archetype == "SWOT":
            labels = ["strength", "weakness", "opportunity", "threat"]
            swot = {k: {"items": []} for k in labels}
            for i, p in enumerate(raw_points[:4]):
                swot[labels[i]]["items"].append(p)
            slide_node["swot"] = swot

        elif slide.archetype == "KeyMetrics":
            metrics = []
            for i in range(0, len(raw_points), 2):
                metrics.append({
                    "title": raw_points[i],
                    "value": raw_points[i + 1] if i + 1 < len(raw_points) else "0",
                    "description": ""
                })
            slide_node["metrics"] = metrics[:3]

        elif slide.archetype == "Table":
            if raw_points:
                headers = [h.strip() for h in raw_points[0].split(",")]
                rows = [[c.strip() for c in r.split(",")] for r in raw_points[1:]]
                slide_node["table"] = {"headers": headers, "rows": rows}

        elif slide.archetype == "TeamProfile":
            members = []
            for i in range(0, len(raw_points), 2):
                members.append({
                    "name": raw_points[i],
                    "role": raw_points[i + 1] if i + 1 < len(raw_points) else "담당 업무",
                    "description": ""
                })
            slide_node["members"] = members[:4]

        elif slide.archetype == "Chart":
            chart = parse_chart(raw_points)
            if chart:
                slide_node["chart"] = chart

        elif slide.archetype == "Donut":
            slide_node["donut"] = {
                "center_text": raw_points[0] if raw_points else "",
                "items": [{"title": p} for p in raw_points[1:5]]
            }

        elif slide.archetype == "Quadrant":
            q_keys = ["q1", "q2", "q3", "q4"]
            slide_node["quadrant"] = {
                key: {"title": raw_points[i] if i < len(raw_points) else f"Quadrant {i + 1}", "content": []}
                for i, key in enumerate(q_keys)
            }

        elif slide.archetype == "PositioningMap":
            slide_node["points"] = parse_positioning_points(raw_points)

        else:
            # 알 수 없는 아키타입 → 기본 content로
            if raw_points:
                slide_node["content"] = raw_points

        # Phase 3: 이미지 경로 처리
        if getattr(slide, "image_path", None):
            slide_node["image_path"] = slide.image_path

        design["slides"].append(slide_node)

    return design


# =========================
# API Endpoints
# =========================
@app.post("/api/generate")
async def generate_ppt(request: GenerateRequest, background_tasks: BackgroundTasks):
    if not request.slides:
        raise HTTPException(status_code=400, detail="최소 1개 이상의 슬라이드가 필요합니다.")

    logger.info(f"PPT 생성 요청 수신 - 슬라이드 수: {len(request.slides)}, 테마: {request.theme_mode}")

    try:
        # 1. 프론트엔드 데이터를 올바른 설계도 형식으로 변환
        ppt_design = convert_frontend_to_design(request.slides)

        # 2. 변환된 결과가 스키마를 통과하는지 사전 검증 (좋은 에러 메시지 제공)
        try:
            validate_ppt_design(ppt_design)
        except ValueError as ve:
            raise HTTPException(status_code=422, detail=f"변환된 데이터가 스키마에 맞지 않습니다: {str(ve)}")

        # 3. 임시 출력 파일 생성
        with tempfile.NamedTemporaryFile(delete=False, suffix=".pptx") as tmp:
            temp_output_path = tmp.name

        # 4. 직접 엔진 호출 (subprocess 완전 제거) + Phase 3 테마 반영
        try:
            build_presentation_from_dict(
                data=ppt_design,
                output_pptx=temp_output_path,
                template_pptx="templates/base.pptx",
                default_mode=request.theme_mode   # Light / Dark 전달
            )
        except Exception as build_err:
            cleanup_file(temp_output_path)
            raise HTTPException(status_code=500, detail=f"PPT 생성 중 오류 발생: {str(build_err)}")

        # 5. 응답 후 파일 정리 예약
        background_tasks.add_task(cleanup_file, temp_output_path)

        logger.info(f"PPT 생성 성공 - 파일 크기: {os.path.getsize(temp_output_path)} bytes")

        return FileResponse(
            path=temp_output_path,
            filename="Presentation.pptx",
            media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation"
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"예상치 못한 오류: {str(e)}")

@app.post("/api/enhance")
async def enhance_text(request: EnhanceRequest):
    """
    AI text formatting endpoint. 
    Currently mocks AI behavior by formatting raw text into clean bullet points with Tone variations.
    Future: Connect to LangChain / LLM API here.
    """
    raw_text = request.text
    tone = request.tone
    
    # Fake AI Processing: Simply split by period or newline and prefix with a bullet
    sentences = [s.strip() for s in raw_text.replace('.', '\n').split('\n') if s.strip()]
    
    if not sentences:
        return {"enhanced_text": ""}
        
    enhanced_points = []
    for s in sentences:
        if "캐주얼" in tone:
            enhanced_points.append(f"{s} 😊")
        elif "설득" in tone:
            enhanced_points.append(f"핵심 포인트: {s}!")
        else:
            # 보고서 모드 (기본)
            enhanced_points.append(f"• {s}")
            
    return {"enhanced_text": "\n".join(enhanced_points)}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
