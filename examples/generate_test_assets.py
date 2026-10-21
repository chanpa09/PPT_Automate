import json
import os
from PIL import Image, ImageDraw

def create_image(filename, width, height, color, text):
    img = Image.new("RGB", (width, height), color)
    draw = ImageDraw.Draw(img)
    draw.rectangle([10, 10, width-10, height-10], outline="white", width=3)
    draw.text((width/2 - 40, height/2 - 10), text, fill="white")
    
    os.makedirs(os.path.dirname(filename), exist_ok=True)
    img.save(filename)
    print(f"Created image: {filename} ({width}x{height})")

def create_theme(filename, mode, primary, secondary, accent):
    theme_data = {
        "color": {
            "primitive": {
                "brand-primary": { "$value": primary, "$type": "color" },
                "brand-secondary": { "$value": secondary, "$type": "color" },
                "brand-accent": { "$value": accent, "$type": "color" },
                "neutral-900": { "$value": "#0F172A", "$type": "color" },
                "neutral-0": { "$value": "#FFFFFF", "$type": "color" },
                "neutral-slate": { "$value": "#475569", "$type": "color" }
            },
            "semantic": {
                "light": {
                    "bg-default": { "$value": "{color.primitive.neutral-0}" },
                    "text-default": { "$value": "{color.primitive.neutral-900}" },
                    "text-muted": { "$value": "{color.primitive.neutral-slate}" },
                    "brand-primary": { "$value": "{color.primitive.brand-primary}" },
                    "brand-secondary": { "$value": "{color.primitive.brand-secondary}" },
                    "brand-accent": { "$value": "{color.primitive.brand-accent}" }
                },
                "dark": {
                    "bg-default": { "$value": "{color.primitive.neutral-900}" },
                    "text-default": { "$value": "{color.primitive.neutral-0}" },
                    "text-muted": { "$value": "{color.primitive.neutral-slate}" },
                    "brand-primary": { "$value": "{color.primitive.brand-primary}" },
                    "brand-secondary": { "$value": "{color.primitive.brand-secondary}" },
                    "brand-accent": { "$value": "{color.primitive.brand-accent}" }
                }
            }
        },
        "mode": mode
    }
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(theme_data, f, indent=2, ensure_ascii=False)
    print(f"Created theme: {filename} (Mode: {mode})")

def create_design(filename, img_wide, img_tall):
    design = {
        "slides": [
            {
                "archetype": "Cover",
                "title": "테마 및 이미지 자동화 빌더 테스트",
                "subtitle": "W3C 디자인 토큰 연동 및 Cover 크롭 구현 검증"
            },
            {
                "archetype": "CoverWithImage",
                "title": "전체 화면 이미지 백그라운드",
                "subtitle": "가독성을 위한 반투명 오버레이 레이아웃",
                "image_path": img_wide
            },
            {
                "archetype": "TitleBody",
                "title": "동적 테마 전환 결과 분석",
                "content": [
                    "W3C Design Tokens JSON 스펙에 의한 색상 스위칭 검증",
                    "Light 모드와 Dark 모드에서 각각 텍스트 가독성 최적화 확인",
                    "Pillow 기반 이미지 종횡비 계산 로직 적용 완료"
                ]
            },
            {
                "archetype": "TextAndImage",
                "title": "본문 설명과 세로 이미지 배치",
                "content": [
                    "왼쪽 텍스트 영역: 내용 설명 및 요약 기술",
                    "오른쪽 이미지 영역: 세로가 긴 이미지를 Cover 모드로 크롭 삽입",
                    "이미지 찌그러짐 방지 공식에 따라 완벽한 핏 제공"
                ],
                "image_path": img_tall
            },
            {
                "archetype": "Chart",
                "title": "브랜드 차트 컬러 검증",
                "chart": {
                    "type": "COLUMN",
                    "categories": ["A사", "B사", "C사"],
                    "series": [
                        { "name": "Primary 실적", "values": [80, 95, 85] },
                        { "name": "Secondary 실적", "values": [65, 70, 75] }
                    ]
                }
            },
            {
                "archetype": "Closing",
                "title": "감사합니다",
                "subtitle": "Q&A 및 피드백"
            }
        ]
    }
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(design, f, indent=2, ensure_ascii=False)
    print(f"Created design spec: {filename}")

if __name__ == "__main__":
    base_dir = os.path.dirname(os.path.abspath(__file__))
    
    img_w_path = os.path.join(base_dir, "test_image_wide.jpg").replace("\\", "/")
    img_t_path = os.path.join(base_dir, "test_image_tall.jpg").replace("\\", "/")
    
    create_image(img_w_path, 800, 400, (37, 99, 235), "WIDE IMAGE")
    create_image(img_t_path, 400, 800, (255, 115, 51), "TALL IMAGE")
    
    theme_dark_path = os.path.join(base_dir, "test_theme_dark.json").replace("\\", "/")
    theme_light_path = os.path.join(base_dir, "test_theme_light.json").replace("\\", "/")
    
    create_theme(theme_dark_path, "dark", "#3B82F6", "#93C5FD", "#FF7333")
    create_theme(theme_light_path, "light", "#2563EB", "#60A5FA", "#FF7333")
    
    design_path = os.path.join(base_dir, "test_design.json").replace("\\", "/")
    create_design(design_path, img_w_path, img_t_path)
