import argparse
import json
import os
import sys
import jsonschema
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.oxml.xmlchemy import OxmlElement
from PIL import Image

def load_schema(schema_path):
    with open(schema_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def validate_json(data, schema):
    jsonschema.validate(instance=data, schema=schema)

def hex_to_rgb(hex_str):
    hex_str = hex_str.lstrip('#')
    if len(hex_str) == 3:
        hex_str = ''.join([c*2 for c in hex_str])
    return RGBColor(*(int(hex_str[i:i+2], 16) for i in (0, 2, 4)))

def parse_theme(theme_path, default_mode="light"):
    """
    W3C Design Tokens 규격의 theme.json을 파싱하고 해석합니다.
    """
    if not theme_path or not os.path.exists(theme_path):
        return None
    try:
        with open(theme_path, 'r', encoding='utf-8') as f:
            theme = json.load(f)
        
        primitive = {}
        prim_data = theme.get("color", {}).get("primitive", {})
        for k, v in prim_data.items():
            primitive[k] = v.get("$value")
        
        def resolve_value(val):
            if isinstance(val, str) and val.startswith("{") and val.endswith("}"):
                path = val[1:-1].split('.')
                if len(path) >= 3 and path[0] == 'color' and path[1] == 'primitive':
                    key = path[2]
                    return primitive.get(key, "#000000")
            return val

        mode = theme.get("mode", default_mode)
        sem_data = theme.get("color", {}).get("semantic", {}).get(mode, {})
        
        resolved_theme = {
            "mode": mode,
            "bg-default": resolve_value(sem_data.get("bg-default", {}).get("$value", "#FFFFFF")),
            "text-default": resolve_value(sem_data.get("text-default", {}).get("$value", "#0F172A")),
            "text-muted": resolve_value(sem_data.get("text-muted", {}).get("$value", "#475569")),
            "brand-primary": resolve_value(sem_data.get("brand-primary", {}).get("$value", "#2563EB")),
            "brand-secondary": resolve_value(sem_data.get("brand-secondary", {}).get("$value", "#93C5FD")),
            "brand-accent": resolve_value(sem_data.get("brand-accent", {}).get("$value", "#FF7333")),
            "neutral-0": primitive.get("neutral-0", "#FFFFFF"),
            "neutral-900": primitive.get("neutral-900", "#0F172A")
        }
        return resolved_theme
    except Exception as e:
        print(f"Warning: 테마 파싱 중 오류 발생. 기본 테마를 사용합니다. ({e})")
        return None

def apply_text_style(paragraph, text, font_name="Pretendard", font_size=Pt(14), font_color=RGBColor(15, 23, 42), bold=False, alignment=None):
    paragraph.text = text
    if alignment is not None:
        paragraph.alignment = alignment
    for run in paragraph.runs:
        run.font.name = font_name
        run.font.size = font_size
        run.font.color.rgb = font_color
        run.font.bold = bold

def set_slide_background(slide, color_hex):
    background = slide.background
    fill = background.fill
    fill.solid()
    fill.fore_color.rgb = hex_to_rgb(color_hex)

def add_cover_image(slide, image_path, left, top, width, height):
    """
    이미지를 종횡비에 맞게 크롭하여 지정된 영역에 Cover(꽉 채움) 방식으로 추가합니다.
    """
    if not os.path.exists(image_path):
        print(f"Warning: 이미지 파일을 찾을 수 없습니다: {image_path}")
        return None
    try:
        with Image.open(image_path) as img:
            w_img, h_img = img.size
        
        W = float(width)
        H = float(height)
        
        r_img = w_img / h_img
        r_box = W / H
        
        crop_left = 0.0
        crop_right = 0.0
        crop_top = 0.0
        crop_bottom = 0.0
        
        if r_img > r_box:
            w_new = h_img * r_box
            dw = w_img - w_new
            crop_left = (dw / 2.0) / w_img
            crop_right = crop_left
        elif r_img < r_box:
            h_new = w_img / r_box
            dh = h_img - h_new
            crop_top = (dh / 2.0) / h_img
            crop_bottom = crop_top
            
        pic = slide.shapes.add_picture(image_path, left, top, width, height)
        pic.crop_left = crop_left
        pic.crop_right = crop_right
        pic.crop_top = crop_top
        pic.crop_bottom = crop_bottom
        return pic
    except Exception as e:
        print(f"Error: 이미지 처리 중 예외 발생: {e}")
        try:
            return slide.shapes.add_picture(image_path, left, top, width, height)
        except Exception:
            return None

def add_overlay(slide, left, top, width, height, opacity_val=50000):
    """
    텍스트 가독성 확보를 위해 지정된 크기의 검은색 반투명 오버레이를 추가합니다.
    """
    rect = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
    rect.fill.solid()
    rect.fill.fore_color.rgb = RGBColor(0, 0, 0)
    rect.line.fill.background()
    
    # XML 네임스페이스 정의 및 투명도 주입
    ns = {'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
    spPr = rect._element.spPr
    solidFill = spPr.find('.//a:solidFill', ns)
    if solidFill is not None:
        srgbClr = solidFill.find('.//a:srgbClr', ns)
        if srgbClr is not None:
            alpha = OxmlElement('a:alpha')
            alpha.set('val', str(opacity_val))
            srgbClr.append(alpha)

def set_shape_color(shape, fill_hex, border_hex=None):
    """
    도형의 채우기 색상과 테두리 색상을 명시적으로 세팅합니다.
    """
    shape.fill.solid()
    shape.fill.fore_color.rgb = hex_to_rgb(fill_hex)
    if border_hex:
        shape.line.color.rgb = hex_to_rgb(border_hex)
        shape.line.width = Pt(1.5)
    else:
        shape.line.fill.background()

def add_chart(slide, chart_data_spec, theme=None):
    chart_type_str = chart_data_spec.get('type', 'COLUMN').upper()
    
    if 'STACKED COLUMN' in chart_type_str:
        ppt_chart_type = XL_CHART_TYPE.COLUMN_STACKED
    elif 'STACKED BAR' in chart_type_str:
        ppt_chart_type = XL_CHART_TYPE.BAR_STACKED
    elif 'HORIZONTAL BAR' in chart_type_str:
        ppt_chart_type = XL_CHART_TYPE.BAR_CLUSTERED
    elif 'COLUMN' in chart_type_str or 'GROUPED BAR' in chart_type_str:
        ppt_chart_type = XL_CHART_TYPE.COLUMN_CLUSTERED
    else:
        ppt_chart_type = XL_CHART_TYPE.COLUMN_CLUSTERED
    
    chart_data = CategoryChartData()
    chart_data.categories = chart_data_spec.get('categories', [])
    for series in chart_data_spec.get('series', []):
        chart_data.add_series(series['name'], tuple(series['values']))

    # 차트 배치 위치 및 크기
    x, y, cx, cy = Inches(1.5), Inches(1.8), Inches(7), Inches(3.5)
    chart_shape = slide.shapes.add_chart(ppt_chart_type, x, y, cx, cy, chart_data)
    chart = chart_shape.chart

    # 테마에 맞춘 차트 컬러 설정
    if theme:
        CHART_COLORS = [
            hex_to_rgb(theme["brand-primary"]),
            hex_to_rgb(theme["brand-secondary"]),
            hex_to_rgb(theme["brand-accent"]),
            hex_to_rgb(theme["text-default"]),
            RGBColor(16, 185, 129),  # Green fallback
        ]
        text_muted_rgb = hex_to_rgb(theme["text-muted"])
    else:
        CHART_COLORS = [
            RGBColor(37, 99, 235),    # Main Blue (#2563EB)
            RGBColor(147, 197, 253),  # Light Blue (#93C5FD)
            RGBColor(15, 23, 42),     # Navy (#0F172A)
            RGBColor(255, 115, 51),   # Orange (#FF7333)
            RGBColor(16, 185, 129),   # Green (#10B981)
        ]
        text_muted_rgb = RGBColor(71, 85, 105) # Slate-600
    
    # 시리즈 컬러 적용
    for i, series in enumerate(chart.series):
        color_idx = i % len(CHART_COLORS)
        fill = series.format.fill
        fill.solid()
        fill.fore_color.rgb = CHART_COLORS[color_idx]
        
    chart.has_legend = True
    chart.legend.position = XL_LEGEND_POSITION.TOP
    chart.legend.include_in_layout = False
    chart.legend.font.name = "Pretendard"
    chart.legend.font.size = Pt(10)
    chart.legend.font.color.rgb = text_muted_rgb

    category_axis = chart.category_axis
    category_axis.tick_labels.font.name = "Pretendard"
    category_axis.tick_labels.font.size = Pt(10)
    category_axis.tick_labels.font.color.rgb = text_muted_rgb

    value_axis = chart.value_axis
    value_axis.tick_labels.font.name = "Pretendard"
    value_axis.tick_labels.font.size = Pt(10)
    value_axis.tick_labels.font.color.rgb = text_muted_rgb
    value_axis.has_major_gridlines = True

def validate_ppt_design(data: dict, schema_path: str = 'schemas/ppt_schema.json') -> None:
    """
    PPT 설계도(dict)를 스키마에 대해 검증합니다.
    검증 실패 시 ValueError를 발생시킵니다 (API에서 잡기 좋게).
    """
    if not os.path.exists(schema_path):
        print(f"Warning: 스키마 파일({schema_path})이 없어 검증을 건너뜁니다.")
        return

    schema = load_schema(schema_path)
    try:
        validate_json(data, schema)
    except jsonschema.exceptions.ValidationError as e:
        raise ValueError(f"JSON 설계도가 규격(ppt_schema.json)과 맞지 않습니다: {e.message}") from e


def build_presentation_from_dict(
    data: dict,
    output_pptx: str,
    template_pptx: str | None = 'templates/base.pptx',
    schema_path: str = 'schemas/ppt_schema.json',
    theme_path: str | None = None,
    default_mode: str = "light"
) -> str:
    """
    JSON dict를 받아 PowerPoint를 직접 빌드합니다.
    Web Studio / API에서 직접 호출하기 위한 주요 진입점입니다.
    """
    # 1. 검증
    validate_ppt_design(data, schema_path)

    # 2. 테마 해석
    theme = parse_theme(theme_path, default_mode)

    # 기본 스타일 폴백
    if theme is None:
        if default_mode == "dark":
            theme = {
                "mode": "dark",
                "bg-default": "#0F172A",
                "text-default": "#FFFFFF",
                "text-muted": "#94A3B8",
                "brand-primary": "#3B82F6",
                "brand-secondary": "#93C5FD",
                "brand-accent": "#FF7333",
                "neutral-0": "#FFFFFF",
                "neutral-900": "#0F172A"
            }
        else:
            theme = {
                "mode": "light",
                "bg-default": "#FFFFFF",
                "text-default": "#0F172A",
                "text-muted": "#475569",
                "brand-primary": "#2563EB",
                "brand-secondary": "#93C5FD",
                "brand-accent": "#FF7333",
                "neutral-0": "#FFFFFF",
                "neutral-900": "#0F172A"
            }

    # 3. PPT 초기화
    if template_pptx and os.path.exists(template_pptx):
        prs = Presentation(template_pptx)
    else:
        prs = Presentation()
        prs.slide_width = Inches(10)
        prs.slide_height = Inches(5.625)

    # 4. 슬라이드 순회 및 생성 (기존 로직 그대로 유지)
    for slide_data in data['slides']:
        archetype = slide_data.get('archetype', 'TitleBody')

        layout_idx = 1
        if archetype in ['Cover', 'CoverWithImage']:
            layout_idx = 0
        elif archetype == 'Closing':
            layout_idx = 5

        try:
            slide_layout = prs.slide_layouts[layout_idx]
        except IndexError:
            slide_layout = prs.slide_layouts[0]

        slide = prs.slides.add_slide(slide_layout)

        # 테마 색상 정의 및 배경 처리
        if archetype in ['Cover', 'Closing']:
            if theme["mode"] == "light":
                bg_color = theme["brand-primary"]
                text_color = "#FFFFFF"
                sub_color = theme["neutral-0"]
            else:
                bg_color = theme["bg-default"]
                text_color = theme["text-default"]
                sub_color = theme["brand-secondary"]
            set_slide_background(slide, bg_color)
        elif archetype == 'CoverWithImage':
            bg_color = "#000000"
            text_color = "#FFFFFF"
            sub_color = theme["brand-secondary"]
            set_slide_background(slide, bg_color)
        else:
            bg_color = theme["bg-default"]
            text_color = theme["text-default"]
            sub_color = theme["brand-primary"]
            set_slide_background(slide, bg_color)

        text_color_rgb = hex_to_rgb(text_color)
        sub_color_rgb = hex_to_rgb(sub_color)
        text_muted_rgb = hex_to_rgb(theme["text-muted"])

        # ==================== 아키타입별 렌더링 (기존 코드 그대로) ====================
        if archetype == 'CoverWithImage':
            img_path = slide_data.get('image_path')
            if img_path:
                add_cover_image(slide, img_path, 0, 0, Inches(10), Inches(5.625))
            add_overlay(slide, 0, 0, Inches(10), Inches(5.625), opacity_val=50000)

            txBox = slide.shapes.add_textbox(Inches(1.0), Inches(1.5), Inches(8.0), Inches(2.625))
            tf = txBox.text_frame
            tf.word_wrap = True
            if 'title' in slide_data:
                p_title = tf.paragraphs[0]
                apply_text_style(p_title, slide_data['title'], font_size=Pt(40), font_color=RGBColor(255, 255, 255), bold=True, alignment=PP_ALIGN.CENTER)
            if 'subtitle' in slide_data:
                p_sub = tf.add_paragraph()
                p_sub.space_before = Pt(14)
                apply_text_style(p_sub, slide_data['subtitle'], font_size=Pt(18), font_color=hex_to_rgb(theme["brand-secondary"]), alignment=PP_ALIGN.CENTER)

        elif archetype == 'TextAndImage':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.6), Inches(8.4), Inches(0.8))
                tf = txBox.text_frame
                tf.word_wrap = True
                p = tf.paragraphs[0]
                apply_text_style(p, slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            if 'content' in slide_data and len(slide_data['content']) > 0:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(1.6), Inches(4.5), Inches(3.2))
                tf = txBox.text_frame
                tf.word_wrap = True
                apply_text_style(tf.paragraphs[0], slide_data['content'][0], font_size=Pt(15), font_color=text_color_rgb)
                tf.paragraphs[0].space_after = Pt(10)
                for point in slide_data['content'][1:]:
                    p = tf.add_paragraph()
                    apply_text_style(p, point, font_size=Pt(15), font_color=text_color_rgb)
                    p.space_after = Pt(10)

            img_path = slide_data.get('image_path')
            if img_path:
                add_cover_image(slide, img_path, Inches(5.6), Inches(1.6), Inches(3.6), Inches(3.2))

        elif archetype == 'TwoColumn':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.8))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            columns = slide_data.get('columns', [])
            for i in range(min(len(columns), 2)):
                col = columns[i]
                left = Inches(0.8) if i == 0 else Inches(5.2)
                top = Inches(1.5)
                width = Inches(4.0)
                height = Inches(3.4)

                card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
                card_bg = "#1E293B" if theme["mode"] == "dark" else "#F1F5F9"
                card_border = theme["brand-primary"] if i == 0 else theme["text-muted"]
                set_shape_color(card, card_bg, card_border)

                txBox = slide.shapes.add_textbox(left + Inches(0.2), top + Inches(0.2), width - Inches(0.4), height - Inches(0.4))
                tf = txBox.text_frame
                tf.word_wrap = True
                p_head = tf.paragraphs[0]
                apply_text_style(p_head, col.get('title', ''), font_size=Pt(16), font_color=text_color_rgb, bold=True)
                p_head.space_after = Pt(8)
                for bullet in col.get('content', []):
                    p = tf.add_paragraph()
                    apply_text_style(p, bullet, font_size=Pt(13), font_color=text_muted_rgb)
                    p.space_after = Pt(4)

        elif archetype == 'ThreeColumn':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.8))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            columns = slide_data.get('columns', [])
            for i in range(min(len(columns), 3)):
                col = columns[i]
                left = Inches(0.8) + i * Inches(2.9)
                top = Inches(1.5)
                width = Inches(2.6)
                height = Inches(3.4)

                card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
                card_bg = "#1E293B" if theme["mode"] == "dark" else "#F1F5F9"
                card_border = theme["brand-primary"] if i == 0 else theme["text-muted"]
                set_shape_color(card, card_bg, card_border)

                txBox = slide.shapes.add_textbox(left + Inches(0.15), top + Inches(0.15), width - Inches(0.3), height - Inches(0.3))
                tf = txBox.text_frame
                tf.word_wrap = True
                p_head = tf.paragraphs[0]
                apply_text_style(p_head, col.get('title', ''), font_size=Pt(14), font_color=text_color_rgb, bold=True)
                p_head.space_after = Pt(8)
                for bullet in col.get('content', []):
                    p = tf.add_paragraph()
                    apply_text_style(p, bullet, font_size=Pt(11), font_color=text_muted_rgb)
                    p.space_after = Pt(4)

        elif archetype == 'BeforeAfter':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.8))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            before_data = slide_data.get('before', {'title': 'Before'})
            left_b, top_b, width_b, height_b = Inches(0.8), Inches(1.5), Inches(4.0), Inches(3.4)
            card_b = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left_b, top_b, width_b, height_b)
            set_shape_color(card_b, "#334155", "#475569")

            txBox_b = slide.shapes.add_textbox(left_b + Inches(0.2), top_b + Inches(0.2), width_b - Inches(0.4), height_b - Inches(0.4))
            tf_b = txBox_b.text_frame
            tf_b.word_wrap = True
            p_head_b = tf_b.paragraphs[0]
            apply_text_style(p_head_b, before_data.get('title', 'Before'), font_size=Pt(18), font_color=RGBColor(241, 245, 249), bold=True)
            p_head_b.space_after = Pt(10)
            for bullet in before_data.get('content', []):
                p = tf_b.add_paragraph()
                apply_text_style(p, bullet, font_size=Pt(13), font_color=RGBColor(203, 213, 225))
                p.space_after = Pt(5)

            after_data = slide_data.get('after', {'title': 'After'})
            left_a, top_a, width_a, height_a = Inches(5.2), Inches(1.5), Inches(4.0), Inches(3.4)
            card_a = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left_a, top_a, width_a, height_a)
            set_shape_color(card_a, theme["brand-primary"], theme["brand-secondary"])

            txBox_a = slide.shapes.add_textbox(left_a + Inches(0.2), top_a + Inches(0.2), width_a - Inches(0.4), height_a - Inches(0.4))
            tf_a = txBox_a.text_frame
            tf_a.word_wrap = True
            p_head_a = tf_a.paragraphs[0]
            apply_text_style(p_head_a, after_data.get('title', 'After'), font_size=Pt(18), font_color=RGBColor(255, 255, 255), bold=True)
            p_head_a.space_after = Pt(10)
            for bullet in after_data.get('content', []):
                p = tf_a.add_paragraph()
                apply_text_style(p, bullet, font_size=Pt(13), font_color=RGBColor(255, 255, 255))
                p.space_after = Pt(5)

        elif archetype == 'StepFlow':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.8))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            steps = slide_data.get('steps', [])
            num_steps = min(len(steps), 4)
            if num_steps > 0:
                card_w = Inches(1.8)
                card_h = Inches(2.5)
                top_y = Inches(1.8)
                total_width = Inches(8.4)
                spacing = (total_width - (card_w * num_steps)) / max(num_steps - 1, 1) if num_steps > 1 else 0

                for idx in range(num_steps):
                    step = steps[idx]
                    left_x = Inches(0.8) + idx * (card_w + spacing)

                    card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left_x, top_y, card_w, card_h)
                    colors = [theme["brand-primary"], theme["brand-secondary"], theme["text-muted"], theme["bg-default"]]
                    border_colors = [theme["brand-secondary"], theme["brand-primary"], theme["text-default"], theme["text-muted"]]
                    card_color = colors[idx % len(colors)]
                    border_color = border_colors[idx % len(border_colors)]

                    if card_color == theme["bg-default"] and theme["mode"] == "dark":
                        card_color = "#1E293B"
                    elif card_color == theme["bg-default"] and theme["mode"] == "light":
                        card_color = "#F8FAFC"

                    set_shape_color(card, card_color, border_color)

                    txBox = slide.shapes.add_textbox(left_x + Inches(0.1), top_y + Inches(0.1), card_w - Inches(0.2), card_h - Inches(0.2))
                    tf = txBox.text_frame
                    tf.word_wrap = True

                    p_num = tf.paragraphs[0]
                    step_text_color = RGBColor(255, 255, 255) if idx == 0 or theme["mode"] == "dark" else hex_to_rgb(theme["text-default"])
                    apply_text_style(p_num, f"0{idx+1}", font_size=Pt(12), font_color=step_text_color, bold=True)
                    p_num.space_after = Pt(4)

                    p_title = tf.add_paragraph()
                    apply_text_style(p_title, step.get('title', ''), font_size=Pt(14), font_color=step_text_color, bold=True)
                    p_title.space_after = Pt(6)

                    if 'description' in step:
                        p_desc = tf.add_paragraph()
                        apply_text_style(p_desc, step['description'], font_size=Pt(11), font_color=step_text_color)

                    if idx < num_steps - 1:
                        arrow_left = left_x + card_w + (spacing - Inches(0.3)) / 2
                        arrow_box = slide.shapes.add_textbox(arrow_left, top_y + Inches(1.0), Inches(0.3), Inches(0.5))
                        apply_text_style(arrow_box.text_frame.paragraphs[0], "▶", font_size=Pt(12), font_color=text_muted_rgb, alignment=PP_ALIGN.CENTER)

        elif archetype == 'Donut':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.8))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            donut_data = slide_data.get('donut', {})
            c_x, c_y, c_w, c_h = Inches(3.6), Inches(1.8), Inches(2.8), Inches(2.8)
            circle = slide.shapes.add_shape(MSO_SHAPE.OVAL, c_x, c_y, c_w, c_h)
            set_shape_color(circle, theme["brand-primary"], theme["brand-secondary"])

            c_tf = circle.text_frame
            c_tf.word_wrap = True
            c_p = c_tf.paragraphs[0]
            apply_text_style(c_p, donut_data.get('center_text', 'Core'), font_size=Pt(18), font_color=RGBColor(255, 255, 255), bold=True, alignment=PP_ALIGN.CENTER)

            items = donut_data.get('items', [])
            positions = [
                (Inches(0.8), Inches(1.6), Inches(2.4), Inches(1.5)),
                (Inches(6.8), Inches(1.6), Inches(2.4), Inches(1.5)),
                (Inches(0.8), Inches(3.3), Inches(2.4), Inches(1.5)),
                (Inches(6.8), Inches(3.3), Inches(2.4), Inches(1.5)),
            ]
            for i in range(min(len(items), 4)):
                pos = positions[i]
                item = items[i]
                txBox = slide.shapes.add_textbox(pos[0], pos[1], pos[2], pos[3])
                tf = txBox.text_frame
                tf.word_wrap = True
                align = PP_ALIGN.RIGHT if i in [0, 2] else PP_ALIGN.LEFT
                p_head = tf.paragraphs[0]
                apply_text_style(p_head, f"• {item.get('title', '')}", font_size=Pt(14), font_color=sub_color_rgb, bold=True, alignment=align)
                p_head.space_after = Pt(4)
                if 'description' in item:
                    p_desc = tf.add_paragraph()
                    apply_text_style(p_desc, item['description'], font_size=Pt(11), font_color=text_muted_rgb, alignment=align)

        elif archetype == 'Quadrant':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.6))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            q_data = slide_data.get('quadrant', {})
            q_keys = ['q1', 'q2', 'q3', 'q4']
            q_positions = [
                (Inches(0.8), Inches(1.4), Inches(4.0), Inches(1.7)),
                (Inches(5.2), Inches(1.4), Inches(4.0), Inches(1.7)),
                (Inches(0.8), Inches(3.3), Inches(4.0), Inches(1.7)),
                (Inches(5.2), Inches(3.3), Inches(4.0), Inches(1.7)),
            ]
            for idx, key in enumerate(q_keys):
                pos = q_positions[idx]
                q_cell = q_data.get(key, {'title': f'Quadrant {idx+1}'})

                card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, pos[0], pos[1], pos[2], pos[3])
                q_colors = [
                    "#F1F5F9" if theme["mode"] == "light" else "#1E293B",
                    theme["brand-primary"],
                    theme["brand-secondary"],
                    "#E2E8F0" if theme["mode"] == "light" else "#334155"
                ]
                border_colors = [theme["text-muted"], theme["brand-secondary"], theme["brand-primary"], theme["text-muted"]]
                set_shape_color(card, q_colors[idx], border_colors[idx])

                txBox = slide.shapes.add_textbox(pos[0] + Inches(0.15), pos[1] + Inches(0.15), pos[2] - Inches(0.3), pos[3] - Inches(0.3))
                tf = txBox.text_frame
                tf.word_wrap = True
                p_head = tf.paragraphs[0]
                q_text_color = RGBColor(255, 255, 255) if idx == 1 or (idx == 2 and theme["mode"] == "dark") else hex_to_rgb(theme["text-default"])
                apply_text_style(p_head, q_cell.get('title', ''), font_size=Pt(14), font_color=q_text_color, bold=True)
                p_head.space_after = Pt(4)
                for bullet in q_cell.get('content', []):
                    p = tf.add_paragraph()
                    apply_text_style(p, bullet, font_size=Pt(11), font_color=q_text_color)
                    p.space_after = Pt(2)

        elif archetype == 'PositioningMap':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.6))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            axis_x = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1.5), Inches(3.0), Inches(7.0), Pt(1.5))
            set_shape_color(axis_x, theme["text-muted"])
            axis_y = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(5.0), Inches(1.3), Pt(1.5), Inches(3.4))
            set_shape_color(axis_y, theme["text-muted"])

            lbl_top = slide.shapes.add_textbox(Inches(4.5), Inches(1.0), Inches(1.0), Inches(0.3))
            apply_text_style(lbl_top.text_frame.paragraphs[0], "+ Y", font_size=Pt(10), font_color=text_muted_rgb, bold=True, alignment=PP_ALIGN.CENTER)
            lbl_bottom = slide.shapes.add_textbox(Inches(4.5), Inches(4.7), Inches(1.0), Inches(0.3))
            apply_text_style(lbl_bottom.text_frame.paragraphs[0], "- Y", font_size=Pt(10), font_color=text_muted_rgb, bold=True, alignment=PP_ALIGN.CENTER)
            lbl_right = slide.shapes.add_textbox(Inches(8.5), Inches(2.85), Inches(0.6), Inches(0.3))
            apply_text_style(lbl_right.text_frame.paragraphs[0], "+ X", font_size=Pt(10), font_color=text_muted_rgb, bold=True)
            lbl_left = slide.shapes.add_textbox(Inches(0.9), Inches(2.85), Inches(0.6), Inches(0.3))
            apply_text_style(lbl_left.text_frame.paragraphs[0], "- X", font_size=Pt(10), font_color=text_muted_rgb, bold=True, alignment=PP_ALIGN.RIGHT)

            points = slide_data.get('points', [])
            for pt in points:
                x_val = pt.get('x', 0)
                y_val = pt.get('y', 0)
                pos_x = Inches(5.0) + (x_val / 100.0) * Inches(3.3)
                pos_y = Inches(3.0) - (y_val / 100.0) * Inches(1.6)

                pt_size = Inches(0.18) if pt.get('is_us', False) else Inches(0.12)
                dot = slide.shapes.add_shape(MSO_SHAPE.OVAL, pos_x - pt_size/2, pos_y - pt_size/2, pt_size, pt_size)
                pt_color = theme["brand-primary"] if pt.get('is_us', False) else theme["brand-accent"]
                border_color = theme["text-default"] if pt.get('is_us', False) else theme["text-muted"]
                set_shape_color(dot, pt_color, border_color)

                txBox = slide.shapes.add_textbox(pos_x + Inches(0.1), pos_y - Inches(0.15), Inches(1.8), Inches(0.35))
                tf = txBox.text_frame
                tf.word_wrap = True
                p = tf.paragraphs[0]
                label_color = theme["brand-primary"] if pt.get('is_us', False) else theme["text-default"]
                apply_text_style(p, pt.get('label', 'Point'), font_size=Pt(11), font_color=hex_to_rgb(label_color), bold=pt.get('is_us', False))

        elif archetype == 'Timeline':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.6))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            line = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.8), Inches(2.5), Inches(8.4), Pt(2))
            set_shape_color(line, theme["text-muted"])

            milestones = slide_data.get('milestones', [])
            num_milestones = min(len(milestones), 5)
            if num_milestones > 0:
                spacing = Inches(8.4) / num_milestones
                for idx in range(num_milestones):
                    ms = milestones[idx]
                    x_center = Inches(0.8) + (spacing * idx) + (spacing / 2)

                    marker = slide.shapes.add_shape(MSO_SHAPE.OVAL, x_center - Inches(0.1), Inches(2.4), Inches(0.2), Inches(0.2))
                    set_shape_color(marker, theme["brand-primary"])

                    txBox = slide.shapes.add_textbox(x_center - Inches(0.7), Inches(2.7), Inches(1.4), Inches(1.0))
                    tf = txBox.text_frame
                    tf.word_wrap = True
                    p_year = tf.paragraphs[0]
                    apply_text_style(p_year, ms.get('year', ''), font_size=Pt(14), font_color=hex_to_rgb(theme["brand-secondary"]), bold=True, alignment=PP_ALIGN.CENTER)
                    p_year.space_after = Pt(4)

                    p_title = tf.add_paragraph()
                    apply_text_style(p_title, ms.get('title', ''), font_size=Pt(12), font_color=text_color_rgb, bold=True, alignment=PP_ALIGN.CENTER)

                    if 'description' in ms:
                        p_desc = tf.add_paragraph()
                        apply_text_style(p_desc, ms['description'], font_size=Pt(10), font_color=text_muted_rgb, alignment=PP_ALIGN.CENTER)

        elif archetype == 'SWOT':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.6))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            swot_data = slide_data.get('swot', {})
            keys = ['strength', 'weakness', 'opportunity', 'threat']
            labels = ['Strength', 'Weakness', 'Opportunity', 'Threat']
            positions = [
                (Inches(0.8), Inches(1.4), Inches(4.0), Inches(1.7)),
                (Inches(5.2), Inches(1.4), Inches(4.0), Inches(1.7)),
                (Inches(0.8), Inches(3.3), Inches(4.0), Inches(1.7)),
                (Inches(5.2), Inches(3.3), Inches(4.0), Inches(1.7)),
            ]
            colors = [
                (theme["brand-primary"], "#FFFFFF"),
                (theme["brand-accent"], "#FFFFFF"),
                (theme["brand-secondary"], "#000000"),
                ("#334155", "#FFFFFF")
            ]

            for idx, key in enumerate(keys):
                pos = positions[idx]
                cell_data = swot_data.get(key, {'items': []})
                card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, pos[0], pos[1], pos[2], pos[3])
                bg_color, fg_color = colors[idx]
                if bg_color == "#334155" and theme["mode"] == "light":
                    bg_color = "#94A3B8"
                set_shape_color(card, bg_color)

                txBox = slide.shapes.add_textbox(pos[0] + Inches(0.15), pos[1] + Inches(0.15), pos[2] - Inches(0.3), pos[3] - Inches(0.3))
                tf = txBox.text_frame
                tf.word_wrap = True
                p_head = tf.paragraphs[0]
                apply_text_style(p_head, labels[idx], font_size=Pt(16), font_color=hex_to_rgb(fg_color), bold=True)
                p_head.space_after = Pt(6)
                for item in cell_data.get('items', []):
                    p = tf.add_paragraph()
                    apply_text_style(p, f"• {item}", font_size=Pt(12), font_color=hex_to_rgb(fg_color))
                    p.space_after = Pt(2)

        elif archetype == 'KeyMetrics':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.6))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            metrics = slide_data.get('metrics', [])
            num_metrics = min(len(metrics), 3)
            if num_metrics > 0:
                card_w = Inches(2.6)
                card_h = Inches(2.5)
                top_y = Inches(2.0)
                spacing = (Inches(8.4) - (card_w * num_metrics)) / max(num_metrics - 1, 1) if num_metrics > 1 else 0

                for idx in range(num_metrics):
                    metric = metrics[idx]
                    left_x = Inches(0.8) + idx * (card_w + spacing)

                    txBox = slide.shapes.add_textbox(left_x, top_y, card_w, card_h)
                    tf = txBox.text_frame
                    tf.word_wrap = True

                    p_val = tf.paragraphs[0]
                    apply_text_style(p_val, metric.get('value', ''), font_size=Pt(48), font_color=hex_to_rgb(theme["brand-primary"]), bold=True, alignment=PP_ALIGN.CENTER)
                    p_val.space_after = Pt(10)

                    p_title = tf.add_paragraph()
                    apply_text_style(p_title, metric.get('title', ''), font_size=Pt(16), font_color=text_color_rgb, bold=True, alignment=PP_ALIGN.CENTER)

                    if 'description' in metric:
                        p_desc = tf.add_paragraph()
                        apply_text_style(p_desc, metric['description'], font_size=Pt(12), font_color=text_muted_rgb, alignment=PP_ALIGN.CENTER)

        elif archetype == 'Table':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.6))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            table_data = slide_data.get('table', {})
            headers = table_data.get('headers', [])
            rows = table_data.get('rows', [])

            if headers or rows:
                num_cols = len(headers) if headers else (len(rows[0]) if rows else 0)
                num_rows = len(rows) + (1 if headers else 0)

                left = Inches(0.8)
                top = Inches(1.5)
                width = Inches(8.4)
                height = Inches(3.5)

                table_shape = slide.shapes.add_table(num_rows, num_cols, left, top, width, height)
                table = table_shape.table

                row_idx = 0
                if headers:
                    for col_idx, header in enumerate(headers):
                        cell = table.cell(row_idx, col_idx)
                        cell.fill.solid()
                        cell.fill.fore_color.rgb = hex_to_rgb(theme["brand-primary"])
                        p = cell.text_frame.paragraphs[0]
                        apply_text_style(p, header, font_size=Pt(12), font_color=RGBColor(255, 255, 255), bold=True, alignment=PP_ALIGN.CENTER)
                    row_idx += 1

                for r_data in rows:
                    for col_idx, val in enumerate(r_data):
                        if col_idx < num_cols:
                            cell = table.cell(row_idx, col_idx)
                            bg = "#F8FAFC" if row_idx % 2 == 1 else "#FFFFFF"
                            if theme["mode"] == "dark":
                                bg = "#1E293B" if row_idx % 2 == 1 else "#0F172A"
                            cell.fill.solid()
                            cell.fill.fore_color.rgb = hex_to_rgb(bg)
                            p = cell.text_frame.paragraphs[0]
                            apply_text_style(p, str(val), font_size=Pt(11), font_color=text_color_rgb, alignment=PP_ALIGN.CENTER)
                    row_idx += 1

        elif archetype == 'TeamProfile':
            if 'title' in slide_data:
                txBox = slide.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8.4), Inches(0.6))
                apply_text_style(txBox.text_frame.paragraphs[0], slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            members = slide_data.get('members', [])
            num_members = min(len(members), 4)
            if num_members > 0:
                member_w = Inches(2.0)
                spacing = (Inches(8.4) - (member_w * num_members)) / max(num_members - 1, 1) if num_members > 1 else 0

                for idx in range(num_members):
                    member = members[idx]
                    left_x = Inches(0.8) + idx * (member_w + spacing)

                    circle = slide.shapes.add_shape(MSO_SHAPE.OVAL, left_x + Inches(0.3), Inches(1.5), Inches(1.4), Inches(1.4))
                    set_shape_color(circle, theme["bg-default"], theme["brand-secondary"])

                    txBox = slide.shapes.add_textbox(left_x, Inches(3.0), member_w, Inches(2.0))
                    tf = txBox.text_frame
                    tf.word_wrap = True

                    p_name = tf.paragraphs[0]
                    apply_text_style(p_name, member.get('name', ''), font_size=Pt(16), font_color=text_color_rgb, bold=True, alignment=PP_ALIGN.CENTER)
                    p_name.space_after = Pt(4)

                    if 'role' in member:
                        p_role = tf.add_paragraph()
                        apply_text_style(p_role, member['role'], font_size=Pt(12), font_color=hex_to_rgb(theme["brand-primary"]), bold=True, alignment=PP_ALIGN.CENTER)
                        p_role.space_after = Pt(8)

                    if 'description' in member:
                        p_desc = tf.add_paragraph()
                        apply_text_style(p_desc, member['description'], font_size=Pt(11), font_color=text_muted_rgb, alignment=PP_ALIGN.CENTER)

        else:
            # 기본 아키타입 (Cover, TitleBody, Chart, Closing)
            if 'title' in slide_data and slide.shapes.title:
                title_p = slide.shapes.title.text_frame.paragraphs[0]
                if archetype in ['Cover', 'Closing']:
                    title_size = Pt(40) if archetype == 'Cover' else Pt(36)
                    apply_text_style(title_p, slide_data['title'], font_size=title_size, font_color=text_color_rgb, bold=True)
                else:
                    apply_text_style(title_p, slide_data['title'], font_size=Pt(28), font_color=text_color_rgb, bold=True)

            if archetype == 'Cover' and 'subtitle' in slide_data:
                try:
                    if len(slide.placeholders) > 1:
                        subtitle_p = slide.placeholders[1].text_frame.paragraphs[0]
                        apply_text_style(subtitle_p, slide_data['subtitle'], font_size=Pt(18), font_color=sub_color_rgb)
                except KeyError:
                    pass

            if 'content' in slide_data and len(slide_data['content']) > 0:
                for shape in slide.placeholders:
                    if shape.has_text_frame and shape.placeholder_format.idx == 1:
                        text_frame = shape.text_frame
                        apply_text_style(text_frame.paragraphs[0], slide_data['content'][0], font_size=Pt(16), font_color=text_muted_rgb)
                        for point in slide_data['content'][1:]:
                            p = text_frame.add_paragraph()
                            apply_text_style(p, point, font_size=Pt(16), font_color=text_muted_rgb)

            if 'chart' in slide_data:
                add_chart(slide, slide_data['chart'], theme=theme)

    # 5. 저장
    output_dir = os.path.dirname(output_pptx)
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)

    prs.save(output_pptx)
    print(f"Presentation saved successfully to {output_pptx}")
    return output_pptx


# =============================================================================
# 하위 호환용 래퍼 (기존 CLI가 그대로 동작하도록 유지)
# =============================================================================
def build_presentation(input_json, output_pptx, template_pptx=None, schema_path='schemas/ppt_schema.json', theme_path=None, default_mode="light"):
    """
    기존 CLI 호환용 함수.
    JSON 파일을 읽은 뒤 build_presentation_from_dict를 호출합니다.
    """
    # 1. JSON 로드
    try:
        with open(input_json, 'r', encoding='utf-8') as f:
            data = json.load(f)
    except json.decoder.JSONDecodeError as e:
        print(f"Error: 입력 JSON 파일({input_json})의 문법이 올바르지 않습니다. ({e})")
        sys.exit(1)
    except FileNotFoundError:
        print(f"Error: 입력 파일({input_json})을 찾을 수 없습니다.")
        sys.exit(1)

    try:
        build_presentation_from_dict(
            data=data,
            output_pptx=output_pptx,
            template_pptx=template_pptx,
            schema_path=schema_path,
            theme_path=theme_path,
            default_mode=default_mode
        )
    except ValueError as e:
        print(f"Error: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"Unexpected error: {e}")
        sys.exit(1)

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Build PPT from JSON specification with dynamic W3C design tokens.')
    parser.add_argument('-i', '--input', required=True, help='Path to input JSON file')
    parser.add_argument('-o', '--output', required=True, help='Path to output PPTX file')
    parser.add_argument('-t', '--template', help='Path to base PPTX template (optional)', default='templates/base.pptx')
    parser.add_argument('-s', '--schema', help='Path to JSON schema file (optional)', default='schemas/ppt_schema.json')
    parser.add_argument('-c', '--theme', help='Path to theme JSON file (optional)', default=None)
    parser.add_argument('-m', '--mode', help='Default mode if no theme provided (light/dark)', default='light')
    args = parser.parse_args()

    build_presentation(args.input, args.output, args.template, args.schema, args.theme, args.mode)
