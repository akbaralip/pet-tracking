import os
import re
import xml.etree.ElementTree as ET
from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

MAX_ASSET_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_RASTER_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
ALLOWED_RASTER_FORMATS = {'JPEG', 'PNG', 'WEBP', 'GIF'}
ALLOWED_ASSET_EXTENSIONS = ALLOWED_RASTER_EXTENSIONS | {'.svg'}
HEX_COLOR_PATTERN = re.compile(r'^#[0-9A-Fa-f]{6}$')
DISALLOWED_SVG_TAGS = ('<script', 'javascript:', 'onload=', 'onerror=', 'onclick=', 'onmouseover=')


def validate_hex_color(value: str):
    if value and not HEX_COLOR_PATTERN.match(value):
        raise ValidationError('Color must be a 6-digit hex code such as #D4AF37.')


def validate_image_or_svg_file(file_obj):
    """
    Validate uploaded product images and transparent try-on overlay assets.
    Supports JPG, JPEG, PNG, WEBP, GIF (via Pillow) and sanitized SVG files.
    """
    if not file_obj:
        return file_obj

    size = getattr(file_obj, 'size', 0)
    if size > MAX_ASSET_SIZE_BYTES:
        raise ValidationError('Asset file size must not exceed 5 MB.')

    filename = getattr(file_obj, 'name', '') or ''
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_ASSET_EXTENSIONS:
        raise ValidationError(
            'Unsupported asset file type. Allowed formats: PNG, WEBP, JPG, JPEG, GIF, SVG.'
        )

    pos = file_obj.tell() if hasattr(file_obj, 'tell') else None
    try:
        if hasattr(file_obj, 'seek'):
            file_obj.seek(0)

        if ext == '.svg':
            raw = file_obj.read()
            text = raw.decode('utf-8', errors='strict') if isinstance(raw, bytes) else str(raw)
            lowered = text.lower()
            for token in DISALLOWED_SVG_TAGS:
                if token in lowered:
                    raise ValidationError('SVG asset contains disallowed scripting content.')
            try:
                root = ET.fromstring(text)
            except ET.ParseError as exc:
                raise ValidationError('Uploaded SVG file is not valid XML.') from exc
            if not root.tag.lower().endswith('svg'):
                raise ValidationError('Uploaded SVG file must have an <svg> root element.')
        else:
            try:
                img = Image.open(file_obj)
                img.verify()
                if img.format and img.format.upper() not in ALLOWED_RASTER_FORMATS:
                    raise ValidationError(
                        'Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP, GIF.'
                    )
            except (UnidentifiedImageError, OSError) as exc:
                raise ValidationError('Uploaded file is not a valid image.') from exc
    finally:
        if pos is not None and hasattr(file_obj, 'seek'):
            file_obj.seek(pos)

    return file_obj
