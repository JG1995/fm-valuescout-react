pub fn parse_height(raw: &str) -> Option<i32> {
    raw.trim()
        .strip_suffix(" cm")
        .and_then(|without_unit| without_unit.parse().ok())
}

fn parse_money_amount(raw: &str) -> Option<i32> {
    if let Some(millions) = raw.strip_suffix('M') {
        let parsed: f64 = millions.trim().parse().ok()?;
        Some((parsed * 1_000_000.0) as i32)
    } else if let Some(thousands) = raw.strip_suffix('K') {
        let parsed: f64 = thousands.trim().parse().ok()?;
        Some((parsed * 1_000.0) as i32)
    } else {
        raw.trim().parse().ok()
    }
}

pub fn parse_transfer_value(raw: &str) -> Option<i32> {
    let stripped = raw.trim().strip_prefix('€')?;
    let upper_bound = if let Some((_, high)) = stripped.split_once(" - ") {
        high.trim()
    } else {
        stripped.trim()
    };
    let upper_bound = upper_bound.strip_prefix('€').unwrap_or(upper_bound);
    parse_money_amount(upper_bound)
}

pub fn parse_wage(raw: &str) -> Option<(i32, Option<String>)> {
    let stripped = raw.trim().strip_prefix('€')?;
    let (amount_part, period) = match stripped.split_once(' ') {
        Some((amount, trailing)) if !trailing.starts_with('K') && !trailing.starts_with('M') => {
            (amount, Some(trailing.to_string()))
        }
        _ => (stripped, None),
    };
    let value = parse_money_amount(amount_part)?;
    Some((value, period))
}

pub fn parse_appearances_start(raw: &str) -> Option<i32> {
    let trimmed = raw.trim();
    let starts = trimmed
        .split_once(' ')
        .map(|(before_parens, _)| before_parens)
        .unwrap_or(trimmed);
    starts.parse().ok()
}

pub fn parse_appearances_sub(raw: &str) -> Option<i32> {
    let trimmed = raw.trim();
    if let Some(open_idx) = trimmed.find('(') {
        let close_idx = trimmed.find(')')?;
        trimmed[open_idx + 1..close_idx].trim().parse().ok()
    } else {
        Some(0)
    }
}

pub fn parse_distance(raw: &str) -> Option<f32> {
    raw.trim()
        .strip_suffix("km")
        .and_then(|without_unit| without_unit.trim().parse().ok())
}

pub fn parse_int(raw: &str) -> Option<i32> {
    raw.trim().parse().ok()
}

pub fn parse_float(raw: &str) -> Option<f64> {
    raw.trim().parse().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    // --- parse_height ---

    #[test]
    fn test_parse_height_cm() {
        assert_eq!(parse_height("199 cm"), Some(199));
        assert_eq!(parse_height("170 cm"), Some(170));
    }

    #[test]
    fn test_parse_height_whitespace() {
        assert_eq!(parse_height(" 199 cm "), Some(199));
    }

    #[test]
    fn test_parse_height_missing_unit() {
        assert_eq!(parse_height("199"), None);
    }

    #[test]
    fn test_parse_height_wrong_format() {
        assert_eq!(parse_height("199cm"), None);
        assert_eq!(parse_height("abc cm"), None);
    }

    #[test]
    fn test_parse_height_empty() {
        assert_eq!(parse_height(""), None);
        assert_eq!(parse_height(" cm"), None);
    }

    #[test]
    fn test_parse_height_zero_or_negative() {
        assert_eq!(parse_height("0 cm"), Some(0));
        assert_eq!(parse_height("-10 cm"), Some(-10));
    }

    // --- parse_money_amount ---

    #[test]
    fn test_parse_money_plain_int() {
        assert_eq!(parse_money_amount("62"), Some(62));
        assert_eq!(parse_money_amount("0"), Some(0));
        assert_eq!(parse_money_amount("-5"), Some(-5));
    }

    #[test]
    fn test_parse_money_millions() {
        assert_eq!(parse_money_amount("62M"), Some(62_000_000));
        assert_eq!(parse_money_amount("15.5M"), Some(15_500_000));
        assert_eq!(parse_money_amount("1.2M"), Some(1_200_000));
        assert_eq!(parse_money_amount("0M"), Some(0));
        assert_eq!(parse_money_amount("-5M"), Some(-5_000_000));
    }

    #[test]
    fn test_parse_money_thousands() {
        assert_eq!(parse_money_amount("74K"), Some(74_000));
        assert_eq!(parse_money_amount("9.5K"), Some(9_500));
        assert_eq!(parse_money_amount("17.25K"), Some(17_250));
        assert_eq!(parse_money_amount("0K"), Some(0));
    }

    #[test]
    fn test_parse_money_fractional_truncation() {
        assert_eq!(parse_money_amount("1.999M"), Some(1_999_000));
    }

    #[test]
    fn test_parse_money_invalid() {
        assert_eq!(parse_money_amount(""), None);
        assert_eq!(parse_money_amount("M"), None);
        assert_eq!(parse_money_amount("K"), None);
        assert_eq!(parse_money_amount("abc"), None);
    }

    // --- parse_transfer_value ---

    #[test]
    fn test_parse_transfer_range() {
        assert_eq!(parse_transfer_value("€62M - €94M"), Some(94_000_000));
        assert_eq!(parse_transfer_value("€15.5M - €23M"), Some(23_000_000));
        assert_eq!(parse_transfer_value("€240K - €2.4M"), Some(2_400_000));
    }

    #[test]
    fn test_parse_transfer_single() {
        assert_eq!(parse_transfer_value("€68M"), Some(68_000_000));
        assert_eq!(parse_transfer_value("€57M"), Some(57_000_000));
        assert_eq!(parse_transfer_value("€28M"), Some(28_000_000));
    }

    #[test]
    fn test_parse_transfer_not_for_sale() {
        assert_eq!(parse_transfer_value("Not for Sale"), None);
    }

    #[test]
    fn test_parse_transfer_invalid() {
        assert_eq!(parse_transfer_value(""), None);
        assert_eq!(parse_transfer_value("€"), None);
        assert_eq!(parse_transfer_value("€abc"), None);
        assert_eq!(parse_transfer_value("62M - 94M"), None);
    }

    // --- parse_wage ---

    #[test]
    fn test_parse_wage_with_period() {
        assert_eq!(
            parse_wage("€74K p/w"),
            Some((74_000, Some("p/w".to_string())))
        );
        assert_eq!(
            parse_wage("€1.2M p/w"),
            Some((1_200_000, Some("p/w".to_string())))
        );
        assert_eq!(
            parse_wage("€17.25K p/w"),
            Some((17_250, Some("p/w".to_string())))
        );
        assert_eq!(
            parse_wage("€9.5K p/w"),
            Some((9_500, Some("p/w".to_string())))
        );
    }

    #[test]
    fn test_parse_wage_no_period() {
        assert_eq!(parse_wage("€74K"), Some((74_000, None)));
        assert_eq!(parse_wage("€100"), Some((100, None)));
    }

    #[test]
    fn test_parse_wage_invalid() {
        assert_eq!(parse_wage(""), None);
        assert_eq!(parse_wage("€"), None);
        assert_eq!(parse_wage("74K p/w"), None);
    }

    // --- parse_appearances_start ---

    #[test]
    fn test_appearances_start_with_subs() {
        assert_eq!(parse_appearances_start("46 (9)"), Some(46));
        assert_eq!(parse_appearances_start("48 (1)"), Some(48));
        assert_eq!(parse_appearances_start("10 (35)"), Some(10));
    }

    #[test]
    fn test_appearances_start_no_subs() {
        assert_eq!(parse_appearances_start("51"), Some(51));
        assert_eq!(parse_appearances_start("0"), Some(0));
    }

    #[test]
    fn test_appearances_start_invalid() {
        assert_eq!(parse_appearances_start(""), None);
        assert_eq!(parse_appearances_start("abc"), None);
        assert_eq!(parse_appearances_start("(9)"), None);
    }

    // --- parse_appearances_sub ---

    #[test]
    fn test_appearances_sub_with_parens() {
        assert_eq!(parse_appearances_sub("46 (9)"), Some(9));
        assert_eq!(parse_appearances_sub("48 (1)"), Some(1));
        assert_eq!(parse_appearances_sub("10 (35)"), Some(35));
    }

    #[test]
    fn test_appearances_sub_no_parens() {
        assert_eq!(parse_appearances_sub("51"), Some(0));
        assert_eq!(parse_appearances_sub("0"), Some(0));
    }

    #[test]
    fn test_appearances_sub_invalid() {
        assert_eq!(parse_appearances_sub(""), Some(0));
        assert_eq!(parse_appearances_sub("(abc)"), None);
        assert_eq!(parse_appearances_sub("46 (9"), None);
        assert_eq!(parse_appearances_sub("()"), None);
    }

    // --- parse_distance ---

    #[test]
    fn test_distance_km() {
        assert_eq!(parse_distance("312.7km"), Some(312.7));
        assert_eq!(parse_distance("415.8km"), Some(415.8));
        assert_eq!(parse_distance("1.1km"), Some(1.1));
    }

    #[test]
    fn test_distance_zero() {
        assert_eq!(parse_distance("0.0km"), Some(0.0));
        assert_eq!(parse_distance("0km"), Some(0.0));
    }

    #[test]
    fn test_distance_negative() {
        assert_eq!(parse_distance("-5.5km"), Some(-5.5));
    }

    #[test]
    fn test_distance_invalid() {
        assert_eq!(parse_distance(""), None);
        assert_eq!(parse_distance("km"), None);
        assert_eq!(parse_distance("312.7"), None);
        assert_eq!(parse_distance("abc km"), None);
    }

    // --- parse_int ---

    #[test]
    fn test_parse_int_valid() {
        assert_eq!(parse_int("153"), Some(153));
        assert_eq!(parse_int("0"), Some(0));
        assert_eq!(parse_int("-5"), Some(-5));
    }

    #[test]
    fn test_parse_int_invalid() {
        assert_eq!(parse_int(""), None);
        assert_eq!(parse_int("abc"), None);
        assert_eq!(parse_int("12.5"), None);
    }

    // --- parse_float ---

    #[test]
    fn test_parse_float_valid() {
        assert_eq!(parse_float("6.93"), Some(6.93));
        assert_eq!(parse_float("0.0"), Some(0.0));
        assert_eq!(parse_float("-5.01"), Some(-5.01));
    }

    #[test]
    fn test_parse_float_invalid() {
        assert_eq!(parse_float(""), None);
        assert_eq!(parse_float("abc"), None);
    }
}
