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
