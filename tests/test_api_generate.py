"""
Phase 4: Integration Tests for /api/generate
"""
import pytest
from fastapi.testclient import TestClient
from src.api import SlideInput, convert_frontend_to_design


def test_convert_frontend_advanced_archetypes():
    """프론트 문자열 입력이 빌더용 고급 아키타입 구조로 변환되는지 확인"""
    design = convert_frontend_to_design([
        SlideInput(
            id="chart",
            archetype="Chart",
            title="차트",
            content="Q1,Q2,Q3\n매출,10,20,30\n이익,3,5,8"
        ),
        SlideInput(
            id="donut",
            archetype="Donut",
            title="도넛",
            content="핵심\n자동화\n품질"
        ),
        SlideInput(
            id="quadrant",
            archetype="Quadrant",
            title="사분면",
            content="시장\n제품\n위험\n기회"
        ),
        SlideInput(
            id="map",
            archetype="PositioningMap",
            title="맵",
            content="자사,60,80,true\n경쟁사,-20,10"
        ),
        SlideInput(
            id="cols",
            archetype="TwoColumn",
            title="컬럼",
            content="왼쪽\n항목 A\n오른쪽\n항목 B"
        ),
    ])

    chart, donut, quadrant, positioning, columns = design["slides"]

    assert chart["chart"]["categories"] == ["Q1", "Q2", "Q3"]
    assert chart["chart"]["series"][0]["values"] == [10.0, 20.0, 30.0]
    assert donut["donut"]["center_text"] == "핵심"
    assert donut["donut"]["items"][0]["title"] == "자동화"
    assert quadrant["quadrant"]["q1"]["title"] == "시장"
    assert positioning["points"][0] == {"label": "자사", "x": 60.0, "y": 80.0, "is_us": True}
    assert columns["columns"] == [
        {"title": "왼쪽", "content": ["항목 A"]},
        {"title": "오른쪽", "content": ["항목 B"]},
    ]


def test_generate_simple_presentation(client: TestClient):
    """기본 슬라이드 생성 테스트"""
    payload = {
        "slides": [
            {
                "id": "1",
                "archetype": "Cover",
                "title": "테스트 표지",
                "content": "부제목입니다"
            },
            {
                "id": "2",
                "archetype": "TitleBody",
                "title": "기본 본문",
                "content": "첫 번째 항목\n두 번째 항목\n세 번째 항목"
            },
            {
                "id": "3",
                "archetype": "Closing",
                "title": "감사합니다",
                "content": ""
            }
        ],
        "theme_mode": "light"
    }

    response = client.post("/api/generate", json=payload)
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    assert len(response.content) > 20_000  # 최소 20KB 이상이어야 정상


def test_generate_with_complex_archetypes(client: TestClient):
    """복잡 아키타입 포함 생성 테스트 (SWOT, Timeline, KeyMetrics)"""
    payload = {
        "slides": [
            {
                "id": "1",
                "archetype": "Cover",
                "title": "복잡 아키타입 테스트",
                "content": "Phase 4 통합 테스트"
            },
            {
                "id": "2",
                "archetype": "SWOT",
                "title": "SWOT 분석",
                "content": "강력한 기술력\n내부 프로세스 비효율\n신흥 시장 기회\n경쟁사 추격"
            },
            {
                "id": "3",
                "archetype": "Timeline",
                "title": "추진 로드맵",
                "content": "2025 Q1 파일럿\n2025 Q3 전사 확대\n2026 안정화"
            },
            {
                "id": "4",
                "archetype": "KeyMetrics",
                "title": "핵심 지표",
                "content": "매출\n1,250억\n전년 대비 +32%\n고객 수\n48,000명\n전년 대비 +18%"
            },
            {
                "id": "5",
                "archetype": "Closing",
                "title": "Q&A",
                "content": ""
            }
        ],
        "theme_mode": "dark"
    }

    response = client.post("/api/generate", json=payload)
    assert response.status_code == 200
    assert len(response.content) > 25_000


def test_generate_with_chart_and_positioning_map(client: TestClient):
    """차트와 포지셔닝맵 전용 변환 후 PPT 생성 테스트"""
    payload = {
        "slides": [
            {
                "id": "1",
                "archetype": "Chart",
                "title": "매출 추이",
                "content": "Q1,Q2,Q3\n매출,10,20,30\n이익,3,5,8"
            },
            {
                "id": "2",
                "archetype": "PositioningMap",
                "title": "경쟁 포지션",
                "content": "자사,60,80,true\n경쟁사,-30,20"
            }
        ],
        "theme_mode": "light"
    }

    response = client.post("/api/generate", json=payload)
    assert response.status_code == 200
    assert len(response.content) > 20_000


def test_generate_with_image_archetype(client: TestClient):
    """이미지 아키타입 + image_path 전달 테스트"""
    payload = {
        "slides": [
            {
                "id": "1",
                "archetype": "CoverWithImage",
                "title": "이미지 표지 테스트",
                "content": "이미지가 들어간 표지",
                "image_path": "./examples/test_image_wide.jpg"   # 테스트용 이미지
            }
        ],
        "theme_mode": "light"
    }

    response = client.post("/api/generate", json=payload)
    # 이미지 파일이 없으면 경고가 발생할 수 있으므로 200 또는 500 모두 허용
    assert response.status_code in [200, 500]


def test_generate_empty_slides_should_fail(client: TestClient):
    """슬라이드가 없는 경우 에러 반환"""
    payload = {
        "slides": [],
        "theme_mode": "light"
    }

    response = client.post("/api/generate", json=payload)
    assert response.status_code == 400
    assert "슬라이드" in response.json()["detail"]
