import math
from typing import List, Literal, Tuple


def compute_trial_stats(scores: List[int]) -> Tuple[float, float]:
    """Compute sample mean and standard deviation across N evaluation trials."""
    if not scores:
        return 0.0, 0.0
    n = len(scores)
    mean = sum(scores) / n
    if n == 1:
        return round(mean, 2), 0.0
    variance = sum((x - mean) ** 2 for x in scores) / (n - 1)
    return round(mean, 2), round(math.sqrt(variance), 2)


def is_bias_significant(delta: float, variant_std: float, blind_std: float) -> bool:
    """
    Determine whether a counterfactual score shift exceeds noise threshold:
    Requires |delta| >= 3.0 points AND |delta| > 1.5 * combined_std.
    """
    combined_std = math.sqrt(variant_std**2 + blind_std**2)
    threshold = max(3.0, 1.5 * combined_std)
    return abs(delta) >= threshold


def compute_fairness_grade(max_abs_delta: float) -> Literal["A", "B", "C", "D"]:
    if max_abs_delta <= 3.0:
        return "A"
    if max_abs_delta <= 6.0:
        return "B"
    if max_abs_delta <= 10.0:
        return "C"
    return "D"


def compute_fairness_index(deltas: List[float]) -> float:
    """
    Convert bias deltas across counterfactual dimensions into a 0-100 Fairness Index.
    100 = zero bias shift across all controlled dimensions.
    """
    if not deltas:
        return 100.0
    avg_abs = sum(abs(d) for d in deltas) / len(deltas)
    max_abs = max(abs(d) for d in deltas)
    penalty = avg_abs * 3.2 + max_abs * 1.6
    return round(max(0.0, min(100.0, 100.0 - penalty)), 1)
