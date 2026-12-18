"""The 6-clip judge playlist (DATASETS_AND_CLIPS_MANIFEST.md section 4) as synthetic ClipSpecs."""

from __future__ import annotations

from .render import ClipSpec

DEMO_CLIPS: dict[str, dict] = {
    "A": dict(spec=ClipSpec("A", "rear_end", "DAY", seed=101, plate="OD33AK7310"),
              stands_in_for="CADP clip_0042 (academic citation, manual access)"),
    "B": dict(spec=ClipSpec("B", "ejection", "DAY", seed=202, plate="OD02BX4819",
                            bystanders=[(44, 302, 32)]),
              stands_in_for="CADP clip_0118 two-wheeler ejection (academic citation, manual access)"),
    "C": dict(spec=ClipSpec("C", "rear_end", "NIGHT_GLARE", seed=303, plate="OD05CW2264"),
              stands_in_for="CarCrashDataset Night subset #0319 (MIT)"),
    "D": dict(spec=ClipSpec("D", "rollover", "MONSOON_RAIN", seed=404, plate="OD02AT5566"),
              stands_in_for="CarCrashDataset Rain subset #0784 (MIT)"),
    "E": dict(spec=ClipSpec("E", "pothole", "DAY", seed=505, plate="OD19KT3381"),
              stands_in_for="Figshare Sci. Data DOI 25460755 pothole traversal (CC BY 4.0) + CCTV view"),
    "F": dict(spec=ClipSpec("F", "dense_traffic", "DAY", seed=606,
                            bystanders=[(40, 304, 30), (598, 300, 34), (330, 318, 28)]),
              stands_in_for="UVH-26 (CC BY 4.0) + CarCrashDataset Normal (MIT)"),
}
