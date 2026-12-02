"""Compare an existing opt-in dress trace; never runs inference or declares visual PASS."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def inspect(directory, output):
    trace = json.loads((directory / 'trace.json').read_text())
    def read(event, name, mode='RGB'):
        with Image.open(directory / trace[event]['images'][name]['file']) as image:
            return image.convert(mode)

    person = read('dress-regions', 'person')
    mask = read('dress-regions', 'dress-mask', 'L')
    protected = read('dress-regions', 'protected', 'L')
    raw = read('dress-result', 'generated')
    final = read('dress-result', 'final')
    # Match preserve_region exactly, including its resize filter.
    aligned = raw.resize(person.size, Image.Resampling.LANCZOS)
    expected = Image.composite(aligned, person, mask)
    source, generated, result = (np.asarray(i) for i in (person, aligned, final))
    alpha = np.asarray(mask)
    changed_by_composite = np.any(generated != result, axis=2)
    source_equal = np.all(source == result, axis=2)
    summary = {
        'trace_directory': str(directory.resolve()),
        'visual_status': 'NOT_ACCEPTED_REQUIRES_ORIGINAL_REGRESSION_INPUTS_AND_REVIEW',
        'warning': 'Raw is before final composite but AFTER mask-constrained sampling. '
                   'Source equality alone cannot identify original fabric or a model artifact.',
        'final_matches_recomputed_composite': bool(np.array_equal(np.asarray(expected), result)),
        'pixels_changed_by_final_composite': int(changed_by_composite.sum()),
        'source_equal_pixels_by_alpha': {
            'zero': int((source_equal & (alpha == 0)).sum()),
            'feather': int((source_equal & (alpha > 0) & (alpha < 255)).sum()),
            'full': int((source_equal & (alpha == 255)).sum()),
        },
        'protected_pixels_changed_from_source': int((~source_equal & (np.asarray(protected) > 0)).sum()),
        'timings_existing_run': {k: v for k, v in trace['dress-result'].items() if k != 'images'},
    }
    output.mkdir(parents=True, exist_ok=False)
    overlay = np.array(person, dtype=float)
    editable = alpha > 0
    overlay[editable] = overlay[editable] * .55 + np.array([255, 60, 60]) * .45
    keep = np.asarray(protected) > 0
    overlay[keep] = overlay[keep] * .55 + np.array([60, 120, 255]) * .45
    overlay = Image.fromarray(overlay.astype('uint8'))
    panels = [('Source', person), ('Edit red / protected blue', overlay),
              ('Before final composite', aligned), ('Final', final)]
    sheet = Image.new('RGB', (person.width * len(panels), person.height + 24), 'white')
    draw = ImageDraw.Draw(sheet)
    for index, (title, image) in enumerate(panels):
        x = index * person.width
        draw.text((x + 4, 4), title, fill='black')
        sheet.paste(image, (x, 24))
    sheet.save(output / 'comparison.png')
    # Separate anatomical left and right hip crops at original resolution.
    points = trace['dress-regions']['points']
    width = np.linalg.norm(np.array(points[5]) - points[6])
    for label, joint in [('left', 11), ('right', 12)]:
        x, y = points[joint]
        radius = int(width * .60)
        box = (max(0, x-radius), max(0, y-radius), min(person.width, x+radius), min(person.height, y+radius))
        crop = Image.new('RGB', ((box[2]-box[0])*4, box[3]-box[1]))
        for index, (_, image) in enumerate(panels):
            crop.paste(image.crop(box), (index * (box[2]-box[0]), 0))
        crop.save(output / (label + '-hip-100pct.png'))
    (output / 'analysis.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--trace', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    inspect(args.trace, args.output)
