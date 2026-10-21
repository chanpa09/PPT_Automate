from pptx import Presentation
from pptx.dml.color import RGBColor

def create_base():
    prs = Presentation()
    
    # 0: Cover (Navy #0F172A)
    layout_cover = prs.slide_layouts[0]
    background = layout_cover.background
    fill = background.fill
    fill.solid()
    fill.fore_color.rgb = RGBColor(15, 23, 42)
    
    # 1: Title & Body (White #FFFFFF)
    layout_body = prs.slide_layouts[1]
    background = layout_body.background
    fill = background.fill
    fill.solid()
    fill.fore_color.rgb = RGBColor(255, 255, 255)
    
    # 5: Closing / Title Only (Navy #0F172A)
    layout_closing = prs.slide_layouts[5]
    background = layout_closing.background
    fill = background.fill
    fill.solid()
    fill.fore_color.rgb = RGBColor(15, 23, 42)
    
    import os
    output_path = os.path.join("templates", "base.pptx")
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    prs.save(output_path)
    print(f"{output_path} template created successfully with custom layout backgrounds.")

if __name__ == "__main__":
    create_base()
