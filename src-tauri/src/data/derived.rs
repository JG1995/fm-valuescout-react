/// Per-90 normalization for integer stats: `(value * 90) / minutes`
pub fn per_90_i32(v: Option<i32>, m: Option<i32>) -> Option<f64> {
    match (v, m) {
        (Some(v), Some(m)) if m > 0 => Some(v as f64 * 90.0 / m as f64),
        _ => None,
    }
}

/// Per-90 normalization for float stats: `(value * 90) / minutes`
pub fn per_90_f64(v: Option<f64>, m: Option<i32>) -> Option<f64> {
    match (v, m) {
        (Some(v), Some(m)) if m > 0 => Some(v * 90.0 / m as f64),
        _ => None,
    }
}

/// Reverse a per-90 value back to the raw total: `round(p90 * minutes / 90)`
pub fn from_per_90(p90: Option<f64>, m: Option<i32>) -> Option<i32> {
    match (p90, m) {
        (Some(p90), Some(m)) if m > 0 => Some((p90 * m as f64 / 90.0).round() as i32),
        _ => None,
    }
}

/// Simple ratio: `num / den`
pub fn ratio(num: Option<i32>, den: Option<i32>) -> Option<f64> {
    match (num, den) {
        (Some(n), Some(d)) if d > 0 => Some(n as f64 / d as f64),
        _ => None,
    }
}
