import numpy as np
import pytest
from PIL import Image
from .official_top import semantic_top_composite


def test_semantic_lower_and_identity_are_exactly_preserved():
    person = Image.new('RGB', (40, 60), (90, 100, 110))
    raw = Image.new('RGB', person.size, (30, 40, 50))
    source = np.zeros((60, 40), dtype='uint8')
    source[10:55, 5:35] = 4  # Source dress, including the lower section.
    source[45:, 5:35] = 5    # Explicit skirt.
    source[5:10, 10:25] = 1
    target = np.zeros_like(source)
    target[12:35, 5:35] = 3
    final, _, lower, protected = semantic_top_composite(person, raw, source, target)
    changed = np.any(np.asarray(final) != np.asarray(person), axis=2)
    assert not np.any(changed & protected)
    assert lower[40, 15] and lower[50, 15]
    assert changed[20, 15]


def test_parser_failure_does_not_return_an_unchanged_success():
    person = Image.new('RGB', (20, 30))
    labels = np.zeros((30, 20), dtype='uint8')
    with pytest.raises(ValueError, match='blouse'):
        semantic_top_composite(person, person, labels, labels)


def test_engine_routes_only_top_only_and_reuses_adapter(monkeypatch):
    from .engine import Engine
    engine = Engine.__new__(Engine)
    person = Image.new('RGB', (20, 30), 'white')
    calls = []
    class Adapter:
        def generate(self, *args):
            calls.append(args)
            return Image.new('RGB', person.size, 'black'), {'strategy':'test'}
    engine._official_top = Adapter()
    engine.steps = 30
    monkeypatch.setenv('ATELIER_VTON_TOP_STRATEGY', 'official')
    assert engine.generate_outfit(person, top=person)['inference']['strategy'] == 'test'
    assert len(calls) == 1
    # Missing pose proves bottom-only and outfit still enter the original path.
    for selection in ({'bottom':person}, {'top':person,'bottom':person}):
        with pytest.raises(AttributeError, match='pose'):
            engine.generate_outfit(person, **selection)
    assert len(calls) == 1
