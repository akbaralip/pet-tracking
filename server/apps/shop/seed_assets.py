from django.core.files.base import ContentFile


def _chain_svg(style: str, stroke_width: int = 12, dash: str = '') -> str:
    dash_attr = f'stroke-dasharray="{dash}"' if dash else ''
    inner_line = ''
    if style == 'cuban':
        inner_line = (
            '<path d="M 40 70 Q 200 195 360 70" fill="none" stroke="#FFFFFF" '
            'stroke-opacity="0.45" stroke-width="5" stroke-dasharray="10 8" stroke-linecap="round"/>'
        )
    elif style == 'rope':
        inner_line = (
            '<path d="M 40 70 Q 200 195 360 70" fill="none" stroke="#52525B" '
            'stroke-opacity="0.45" stroke-width="4" stroke-dasharray="6 6" stroke-linecap="round"/>'
        )
    elif style == 'figaro':
        inner_line = (
            '<path d="M 40 70 Q 200 195 360 70" fill="none" stroke="#FFFFFF" '
            'stroke-opacity="0.5" stroke-width="4" stroke-dasharray="18 6 6 6" stroke-linecap="round"/>'
        )
    elif style == 'snake':
        inner_line = (
            '<path d="M 40 70 Q 200 195 360 70" fill="none" stroke="#F8FAFC" '
            'stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>'
        )
    elif style == 'classic':
        inner_line = (
            '<path d="M 40 70 Q 200 195 360 70" fill="none" stroke="#F1F5F9" '
            'stroke-opacity="0.55" stroke-width="4" stroke-dasharray="12 6" stroke-linecap="round"/>'
        )

    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" width="400" height="200">
  <defs>
    <linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E2E8F0"/>
      <stop offset="50%" stop-color="#94A3B8"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
    <filter id="dropShadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0F172A" flood-opacity="0.28"/>
    </filter>
  </defs>
  <g filter="url(#dropShadow)">
    <path d="M 40 70 Q 200 195 360 70" fill="none" stroke="url(#metalGrad)"
          stroke-width="{stroke_width}" stroke-linecap="round" {dash_attr}/>
    {inner_line}
    <circle cx="200" cy="133" r="6" fill="none" stroke="#CBD5E1" stroke-width="3"/>
  </g>
</svg>'''


def _locket_svg(kind: str) -> str:
    shape_map = {
        'round': '<circle cx="80" cy="92" r="44" fill="url(#locketMetal)" stroke="#475569" stroke-width="3"/>'
                 '<circle cx="80" cy="92" r="35" fill="none" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="1.5"/>',
        'heart': '<path d="M80 132 C80 132 32 102 32 68 C32 50 47 38 62 38 C71 38 77 43 80 49 '
                 'C83 43 89 38 98 38 C113 38 128 50 128 68 C128 102 80 132 80 132 Z" '
                 'fill="url(#locketMetal)" stroke="#475569" stroke-width="3"/>',
        'bone': '<path d="M44 76 C33 76 26 67 30 57 C34 48 47 49 52 58 L108 58 '
                'C113 49 126 48 130 57 C134 67 127 76 116 76 C127 76 134 86 130 96 '
                'C126 105 113 104 108 95 L52 95 C47 104 34 105 30 96 C26 86 33 76 44 76 Z" '
                'fill="url(#locketMetal)" stroke="#475569" stroke-width="3"/>',
        'paw': '<ellipse cx="80" cy="100" rx="28" ry="22" fill="url(#locketMetal)" stroke="#475569" stroke-width="3"/>'
               '<circle cx="48" cy="68" r="10" fill="url(#locketMetal)" stroke="#475569" stroke-width="2.5"/>'
               '<circle cx="69" cy="54" r="10" fill="url(#locketMetal)" stroke="#475569" stroke-width="2.5"/>'
               '<circle cx="91" cy="54" r="10" fill="url(#locketMetal)" stroke="#475569" stroke-width="2.5"/>'
               '<circle cx="112" cy="68" r="10" fill="url(#locketMetal)" stroke="#475569" stroke-width="2.5"/>',
        'name': '<rect x="28" y="64" width="104" height="44" rx="14" fill="url(#locketMetal)" stroke="#475569" stroke-width="3"/>'
                '<rect x="35" y="71" width="90" height="30" rx="10" fill="none" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="1.5"/>',
        'qr': '<rect x="36" y="50" width="88" height="88" rx="16" fill="url(#locketMetal)" stroke="#475569" stroke-width="3"/>'
              '<rect x="52" y="66" width="18" height="18" rx="3" fill="#1E293B"/>'
              '<rect x="90" y="66" width="18" height="18" rx="3" fill="#1E293B"/>'
              '<rect x="52" y="104" width="18" height="18" rx="3" fill="#1E293B"/>'
              '<rect x="76" y="90" width="10" height="10" fill="#1E293B"/>'
              '<rect x="94" y="104" width="14" height="14" rx="2" fill="#1E293B"/>',
    }
    shape = shape_map.get(kind, shape_map['round'])
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <defs>
    <linearGradient id="locketMetal" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F8FAFC"/>
      <stop offset="50%" stop-color="#CBD5E1"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
    <filter id="locketShadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0F172A" flood-opacity="0.28"/>
    </filter>
  </defs>
  <g filter="url(#locketShadow)">
    <circle cx="80" cy="36" r="10" fill="none" stroke="#94A3B8" stroke-width="4"/>
    {shape}
  </g>
</svg>'''


def _product_card_svg(title: str, subtitle: str, accent: str, bg_end: str) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" width="600" height="450">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F8FAFC"/>
      <stop offset="100%" stop-color="{bg_end}"/>
    </linearGradient>
    <linearGradient id="ring" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{accent}"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
  </defs>
  <rect width="600" height="450" rx="28" fill="url(#bg)"/>
  <circle cx="300" cy="195" r="120" fill="#FFFFFF" fill-opacity="0.72"/>
  <path d="M 155 155 Q 300 295 445 155" fill="none" stroke="url(#ring)" stroke-width="18" stroke-linecap="round"/>
  <circle cx="300" cy="255" r="36" fill="url(#ring)" stroke="#FFFFFF" stroke-width="4"/>
  <text x="300" y="365" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="700"
        fill="#0F172A" text-anchor="middle">{title}</text>
  <text x="300" y="395" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="500"
        fill="#64748B" text-anchor="middle">{subtitle}</text>
</svg>'''


def make_svg_file(filename: str, svg_text: str) -> ContentFile:
    return ContentFile(svg_text.encode('utf-8'), name=filename)


def get_chain_svg(slug: str) -> ContentFile:
    style_map = {
        'classic-link': ('classic', 13, '12 4'),
        'cuban-link': ('cuban', 16, ''),
        'rope-chain': ('rope', 13, ''),
        'figaro-chain': ('figaro', 12, ''),
        'snake-chain': ('snake', 11, ''),
        'minimal-chain': ('minimal', 7, ''),
    }
    style, width, dash = style_map.get(slug, ('classic', 12, ''))
    return make_svg_file(f'{slug}.svg', _chain_svg(style, width, dash))


def get_locket_svg(slug: str) -> ContentFile:
    kind_map = {
        'round-locket': 'round',
        'heart-locket': 'heart',
        'bone-shaped-locket': 'bone',
        'paw-shaped-locket': 'paw',
        'name-locket': 'name',
        'qr-locket': 'qr',
    }
    kind = kind_map.get(slug, 'round')
    return make_svg_file(f'{slug}.svg', _locket_svg(kind))


def get_product_svg(slug: str, title: str, subtitle: str, accent: str, bg_end: str) -> ContentFile:
    return make_svg_file(f'{slug}.svg', _product_card_svg(title, subtitle, accent, bg_end))
