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

#[cfg(test)]
mod tests {
    use super::*;

    // ── per_90_i32 ──────────────────────────────────────────────────────

    #[test]
    fn per_90_i32_normal() {
        let result = per_90_i32(Some(10), Some(900));
        assert!(result.is_some());
        assert!((result.unwrap() - 1.0).abs() < f64::EPSILON);
    }

    #[test]
    fn per_90_i32_haaland_goals() {
        // 32 goals in 3490 minutes
        let result = per_90_i32(Some(32), Some(3490));
        assert!(result.is_some());
        let expected = 32.0 * 90.0 / 3490.0;
        assert!((result.unwrap() - expected).abs() < 1e-10);
    }

    #[test]
    fn per_90_i32_zero_minutes() {
        assert_eq!(per_90_i32(Some(5), Some(0)), None);
    }

    #[test]
    fn per_90_i32_negative_minutes() {
        assert_eq!(per_90_i32(Some(10), Some(-1)), None);
    }

    #[test]
    fn per_90_i32_none_value() {
        assert_eq!(per_90_i32(None, Some(900)), None);
    }

    #[test]
    fn per_90_i32_none_minutes() {
        assert_eq!(per_90_i32(Some(10), None), None);
    }

    #[test]
    fn per_90_i32_both_none() {
        assert_eq!(per_90_i32(None, None), None);
    }

    #[test]
    fn per_90_i32_zero_value() {
        let result = per_90_i32(Some(0), Some(900));
        assert!(result.is_some());
        assert!((result.unwrap() - 0.0).abs() < f64::EPSILON);
    }

    // ── per_90_f64 ──────────────────────────────────────────────────────

    #[test]
    fn per_90_f64_normal() {
        let result = per_90_f64(Some(5.0), Some(900));
        assert!(result.is_some());
        assert!((result.unwrap() - 0.5).abs() < f64::EPSILON);
    }

    #[test]
    fn per_90_f64_zero_minutes() {
        assert_eq!(per_90_f64(Some(5.0), Some(0)), None);
    }

    #[test]
    fn per_90_f64_negative_minutes() {
        assert_eq!(per_90_f64(Some(5.0), Some(-100)), None);
    }

    #[test]
    fn per_90_f64_none_value() {
        assert_eq!(per_90_f64(None, Some(900)), None);
    }

    #[test]
    fn per_90_f64_none_minutes() {
        assert_eq!(per_90_f64(Some(5.0), None), None);
    }

    #[test]
    fn per_90_f64_both_none() {
        assert_eq!(per_90_f64(None, None), None);
    }

    // ── from_per_90 ─────────────────────────────────────────────────────

    #[test]
    fn from_per_90_normal() {
        let result = from_per_90(Some(1.0), Some(900));
        assert_eq!(result, Some(10));
    }

    #[test]
    fn from_per_90_rounds_result() {
        // 0.825 per 90 over 900 minutes = 8.25 → rounds to 8
        let result = from_per_90(Some(0.825), Some(900));
        assert_eq!(result, Some(8));
    }

    #[test]
    fn from_per_90_zero_minutes() {
        assert_eq!(from_per_90(Some(1.0), Some(0)), None);
    }

    #[test]
    fn from_per_90_negative_minutes() {
        assert_eq!(from_per_90(Some(1.0), Some(-1)), None);
    }

    #[test]
    fn from_per_90_none_per90() {
        assert_eq!(from_per_90(None, Some(900)), None);
    }

    #[test]
    fn from_per_90_none_minutes() {
        assert_eq!(from_per_90(Some(1.0), None), None);
    }

    // ── Round-trip: per_90 → from_per_90 ────────────────────────────────

    #[test]
    fn round_trip_per_90_i32() {
        let p90 = per_90_i32(Some(32), Some(3490)).unwrap();
        let raw_back = from_per_90(Some(p90), Some(3490));
        assert_eq!(raw_back, Some(32));
    }

    #[test]
    fn round_trip_per_90_f64() {
        let p90 = per_90_f64(Some(5.0), Some(900)).unwrap();
        let raw_back = from_per_90(Some(p90), Some(900));
        assert_eq!(raw_back, Some(5));
    }

    #[test]
    fn round_trip_idempotent() {
        // f(f(x)) === f(x) for the per_90 → from_per_90 → per_90 chain
        let p90 = per_90_i32(Some(10), Some(900)).unwrap();
        let raw = from_per_90(Some(p90), Some(900)).unwrap();
        let p90_again = per_90_i32(Some(raw), Some(900)).unwrap();
        assert!((p90 - p90_again).abs() < 1e-10);
    }

    // ── ratio ───────────────────────────────────────────────────────────

    #[test]
    fn ratio_normal() {
        let result = ratio(Some(3), Some(4));
        assert!(result.is_some());
        assert!((result.unwrap() - 0.75).abs() < f64::EPSILON);
    }

    #[test]
    fn ratio_zero_denominator() {
        assert_eq!(ratio(Some(5), Some(0)), None);
    }

    #[test]
    fn ratio_negative_denominator() {
        assert_eq!(ratio(Some(5), Some(-1)), None);
    }

    #[test]
    fn ratio_none_numerator() {
        assert_eq!(ratio(None, Some(4)), None);
    }

    #[test]
    fn ratio_none_denominator() {
        assert_eq!(ratio(Some(3), None), None);
    }

    #[test]
    fn ratio_both_none() {
        assert_eq!(ratio(None, None), None);
    }

    #[test]
    fn ratio_zero_numerator() {
        let result = ratio(Some(0), Some(4));
        assert!(result.is_some());
        assert!((result.unwrap() - 0.0).abs() < f64::EPSILON);
    }

    #[test]
    fn ratio_equal_numerator_denominator() {
        let result = ratio(Some(7), Some(7));
        assert!(result.is_some());
        assert!((result.unwrap() - 1.0).abs() < f64::EPSILON);
    }

    #[test]
    fn ratio_pass_completion() {
        // 1048 completed / 1173 attempted = Haaland's pass ratio
        let result = ratio(Some(1048), Some(1173));
        assert!(result.is_some());
        let expected = 1048.0 / 1173.0;
        assert!((result.unwrap() - expected).abs() < 1e-10);
    }
}
