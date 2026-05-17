use arrow::array::{Array, Float64Array, Float64Builder};
use arrow::datatypes::{DataType, Field};
use arrow::record_batch::RecordBatch;
use evalexpr::{ContextWithMutableVariables, HashMapContext, Value};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;

use crate::data::arrow::percentile_rank;

pub use crate::metric::persistence::{load_custom_metrics as load, save_custom_metrics as save};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum MetricProvenance {
    Preset,
    User,
}

impl Default for MetricProvenance {
    fn default() -> Self {
        Self::User
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomMetric {
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    pub formula: String,
    #[serde(default)]
    pub provenance: MetricProvenance,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
}

impl CustomMetric {
    pub fn metric_refs(&self) -> Vec<String> {
        let mut refs = Vec::new();
        let mut chars = self.formula.chars().peekable();
        while let Some(c) = chars.next() {
            if c == '@' {
                let mut name = String::new();
                while let Some(&nc) = chars.peek() {
                    if nc.is_alphanumeric() || nc == '_' || nc == '-' {
                        name.push(nc);
                        chars.next();
                    } else {
                        break;
                    }
                }
                if !name.is_empty() && !refs.contains(&name) {
                    refs.push(name);
                }
            }
        }
        refs
    }
}

pub fn eval_formula(formula: &str, values: &HashMap<String, f64>) -> Option<f64> {
    let mut ctx = HashMapContext::new();
    let expr = replace_at_refs(formula, values, &mut ctx)?;
    evalexpr::eval_float_with_context(&expr, &ctx).ok()
}

fn replace_at_refs(
    formula: &str,
    values: &HashMap<String, f64>,
    ctx: &mut HashMapContext,
) -> Option<String> {
    let mut out = String::with_capacity(formula.len());
    let mut chars = formula.chars().peekable();
    let mut n = 0u32;

    while let Some(c) = chars.next() {
        if c == '@' {
            let mut name = String::new();
            while let Some(&nc) = chars.peek() {
                if nc.is_alphanumeric() || nc == '_' || nc == '-' {
                    name.push(nc);
                    chars.next();
                } else {
                    break;
                }
            }
            if name.is_empty() {
                continue;
            }
            let val = values.get(&name).copied().unwrap_or(f64::NAN);
            let safe = format!("__v{n}__");
            n += 1;
            ctx.set_value(safe.clone(), Value::Float(val)).ok()?;
            out.push_str(&safe);
        } else {
            out.push(c);
        }
    }
    Some(out)
}

pub fn compute_derived_metrics(
    pct_batch: &RecordBatch,
    custom_metrics: &[CustomMetric],
) -> Result<RecordBatch, String> {
    let num_rows = pct_batch.num_rows();
    let mut col_index: HashMap<String, usize> = pct_batch
        .schema()
        .fields()
        .iter()
        .enumerate()
        .map(|(i, f)| (f.name().clone(), i))
        .collect();

    let mut batch = pct_batch.clone();

    for cm in custom_metrics {
        let mut raw = vec![f64::NAN; num_rows];

        let ref_indices: Vec<(String, usize)> = cm
            .metric_refs()
            .into_iter()
            .filter_map(|name| {
                col_index.get(&name).map(|&idx| (name, idx))
            })
            .collect();

        let ref_arrays: Vec<(String, &Float64Array)> = ref_indices
            .iter()
            .filter_map(|(name, idx)| {
                batch
                    .column(*idx)
                    .as_any()
                    .downcast_ref::<Float64Array>()
                    .map(|arr| (name.clone(), arr))
            })
            .collect();

        for row in 0..num_rows {
            let mut values = HashMap::with_capacity(ref_arrays.len());
            for (name, arr) in &ref_arrays {
                if arr.is_null(row) {
                    continue;
                }
                values.insert(name.clone(), arr.value(row));
            }
            raw[row] = eval_formula(&cm.formula, &values).unwrap_or(f64::NAN);
        }

        let mut pool: Vec<f64> = raw.iter().copied().filter(|v| v.is_finite()).collect();
        pool.sort_unstable_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
        let all_same = pool.len() <= 1 || pool.first() == pool.last();

        let mut builder = Float64Builder::with_capacity(num_rows);
        for &v in &raw {
            if v.is_nan() {
                builder.append_null();
            } else if all_same {
                builder.append_value(50.0);
            } else {
                builder.append_value(percentile_rank(&pool, v));
            }
        }

        let col: Arc<dyn Array> = Arc::new(builder.finish());
        let mut fields = batch.schema().fields().to_vec();
        fields.push(Arc::new(Field::new(&cm.name, DataType::Float64, true)));
        let schema = Arc::new(arrow::datatypes::Schema::new(fields));
        let mut cols = batch.columns().to_vec();
        let new_idx = cols.len();
        cols.push(col);
        batch = RecordBatch::try_new(schema, cols)
            .map_err(|e| format!("batch extend {}: {e}", cm.name))?;
        col_index.insert(cm.name.clone(), new_idx);
    }

    Ok(batch)
}

#[cfg(test)]
mod tests {
    use super::*;
    use arrow::array::Array;
    use arrow::datatypes::Schema;
    use evalexpr::Context;

    // ── MetricProvenance ──────────────────────────────────────────────────

    #[test]
    fn provenance_default_is_user() {
        assert_eq!(MetricProvenance::default(), MetricProvenance::User);
    }

    #[test]
    fn provenance_serde_snake_case() {
        let json = serde_json::to_string(&MetricProvenance::Preset).unwrap();
        assert_eq!(json, "\"preset\"");
        let back: MetricProvenance = serde_json::from_str(&json).unwrap();
        assert_eq!(back, MetricProvenance::Preset);
    }

    #[test]
    fn provenance_equality() {
        assert_eq!(MetricProvenance::Preset, MetricProvenance::Preset);
        assert_ne!(MetricProvenance::Preset, MetricProvenance::User);
    }

    // ── CustomMetric::metric_refs ─────────────────────────────────────────

    fn make_metric(formula: &str) -> CustomMetric {
        CustomMetric {
            name: "test".into(),
            description: None,
            formula: formula.into(),
            provenance: MetricProvenance::User,
            source: None,
        }
    }

    #[test]
    fn metric_refs_single_ref() {
        assert_eq!(make_metric("@goals_per_90").metric_refs(), vec!["goals_per_90"]);
    }

    #[test]
    fn metric_refs_multiple_refs() {
        assert_eq!(
            make_metric("@goals_per_90 + @assists_per_90").metric_refs(),
            vec!["goals_per_90", "assists_per_90"]
        );
    }

    #[test]
    fn metric_refs_deduplicates() {
        assert_eq!(make_metric("@a + @a").metric_refs(), vec!["a"]);
    }

    #[test]
    fn metric_refs_no_refs() {
        assert!(make_metric("1 + 2").metric_refs().is_empty());
    }

    #[test]
    fn metric_refs_trailing_at_sign() {
        assert!(make_metric("foo @").metric_refs().is_empty());
    }

    #[test]
    fn metric_refs_bare_at_sign() {
        assert!(make_metric("@").metric_refs().is_empty());
    }

    #[test]
    fn metric_refs_hyphen_and_underscore() {
        assert_eq!(
            make_metric("@key_tackles + @shots-blocked").metric_refs(),
            vec!["key_tackles", "shots-blocked"]
        );
    }

    #[test]
    fn metric_refs_adjacent_at_signs() {
        // @a is consumed, then @b starts at the next @
        assert_eq!(make_metric("@a@b").metric_refs(), vec!["a", "b"]);
    }

    #[test]
    fn metric_refs_at_followed_by_non_identifier_char() {
        // @! → empty name, skipped; @2 → numeric start is alphanumeric
        assert_eq!(make_metric("@! + @2").metric_refs(), vec!["2"]);
    }

    #[test]
    fn metric_refs_numeric_in_name() {
        assert_eq!(make_metric("@x1y2").metric_refs(), vec!["x1y2"]);
    }

    #[test]
    fn metric_refs_preserves_order() {
        assert_eq!(
            make_metric("@z + @a + @m").metric_refs(),
            vec!["z", "a", "m"]
        );
    }

    // ── replace_at_refs ───────────────────────────────────────────────────

    #[test]
    fn replace_at_refs_single() {
        let mut values = HashMap::new();
        values.insert("x".into(), 10.0);
        let mut ctx = HashMapContext::new();
        let result = replace_at_refs("@x + 5", &values, &mut ctx);
        assert_eq!(result, Some("__v0__ + 5".to_string()));
    }

    #[test]
    fn replace_at_refs_multiple() {
        let mut values = HashMap::new();
        values.insert("a".into(), 1.0);
        values.insert("b".into(), 2.0);
        let mut ctx = HashMapContext::new();
        let result = replace_at_refs("@a + @b", &values, &mut ctx);
        assert_eq!(result, Some("__v0__ + __v1__".to_string()));
    }

    #[test]
    fn replace_at_refs_missing_value_substitutes_nan() {
        let values = HashMap::new();
        let mut ctx = HashMapContext::new();
        let result = replace_at_refs("@missing", &values, &mut ctx);
        assert_eq!(result, Some("__v0__".to_string()));
        // The context variable should exist with NaN value
        let val = ctx.get_value("__v0__");
        assert!(val.is_some());
        match val.unwrap() {
            Value::Float(f) => assert!(f.is_nan()),
            other => panic!("expected Float(NaN), got {:?}", other),
        }
    }

    #[test]
    fn replace_at_refs_no_refs() {
        let values = HashMap::new();
        let mut ctx = HashMapContext::new();
        let result = replace_at_refs("1 + 2", &values, &mut ctx);
        assert_eq!(result, Some("1 + 2".to_string()));
    }

    #[test]
    fn replace_at_refs_bare_at_skipped() {
        let values = HashMap::new();
        let mut ctx = HashMapContext::new();
        let result = replace_at_refs("1 @ + 2", &values, &mut ctx);
        assert_eq!(result, Some("1  + 2".to_string()));
    }

    // ── eval_formula ──────────────────────────────────────────────────────

    #[test]
    fn eval_addition() {
        let mut v = HashMap::new();
        v.insert("a".into(), 1.0);
        v.insert("b".into(), 2.0);
        assert_eq!(eval_formula("@a + @b", &v), Some(3.0));
    }

    #[test]
    fn eval_subtraction() {
        let mut v = HashMap::new();
        v.insert("a".into(), 5.0);
        v.insert("b".into(), 3.0);
        assert_eq!(eval_formula("@a - @b", &v), Some(2.0));
    }

    #[test]
    fn eval_multiplication() {
        let mut v = HashMap::new();
        v.insert("a".into(), 3.0);
        v.insert("b".into(), 4.0);
        assert_eq!(eval_formula("@a * @b", &v), Some(12.0));
    }

    #[test]
    fn eval_division() {
        let mut v = HashMap::new();
        v.insert("a".into(), 10.0);
        v.insert("b".into(), 2.0);
        assert_eq!(eval_formula("@a / @b", &v), Some(5.0));
    }

    #[test]
    fn eval_single_variable() {
        let mut v = HashMap::new();
        v.insert("x".into(), 42.0);
        assert_eq!(eval_formula("@x", &v), Some(42.0));
    }

    #[test]
    fn eval_no_variables_float_literals() {
        assert_eq!(eval_formula("1.0 + 2.0", &HashMap::new()), Some(3.0));
    }

    #[test]
    fn eval_integer_literals_returns_none() {
        // evalexpr treats "1 + 2" as integer arithmetic; eval_float_with_context rejects it
        assert_eq!(eval_formula("1 + 2", &HashMap::new()), None);
    }

    #[test]
    fn eval_parenthesized_expression() {
        let mut v = HashMap::new();
        v.insert("a".into(), 10.0);
        v.insert("b".into(), 5.0);
        v.insert("c".into(), 3.0);
        assert_eq!(eval_formula("(@a + @b) / @c", &v), Some(5.0));
    }

    #[test]
    fn eval_invalid_syntax_returns_none() {
        let mut v = HashMap::new();
        v.insert("a".into(), 1.0);
        // Incomplete expression after replacement: "__v0__ +"
        assert_eq!(eval_formula("@a +", &v), None);
    }

    #[test]
    fn eval_missing_variable_propagates_nan() {
        let mut v = HashMap::new();
        v.insert("a".into(), 1.0);
        // @b is missing → NaN → 1 + NaN = NaN
        let result = eval_formula("@a + @b", &v);
        assert!(result.is_some());
        assert!(result.unwrap().is_nan());
    }

    #[test]
    fn eval_empty_formula_returns_none() {
        assert_eq!(eval_formula("", &HashMap::new()), None);
    }

    // ── CustomMetric serialization ───────────────────────────────────────

    #[test]
    fn custom_metric_serde_roundtrip_full() {
        let cm = CustomMetric {
            name: "test_metric".into(),
            description: Some("A test".into()),
            formula: "@a + @b".into(),
            provenance: MetricProvenance::User,
            source: Some("community".into()),
        };
        let json = serde_json::to_string(&cm).unwrap();
        let back: CustomMetric = serde_json::from_str(&json).unwrap();
        assert_eq!(back.name, "test_metric");
        assert_eq!(back.description, Some("A test".into()));
        assert_eq!(back.formula, "@a + @b");
        assert_eq!(back.provenance, MetricProvenance::User);
        assert_eq!(back.source, Some("community".into()));
    }

    #[test]
    fn custom_metric_skip_serializing_none_fields() {
        let cm = CustomMetric {
            name: "test".into(),
            description: None,
            formula: "@x".into(),
            provenance: MetricProvenance::User,
            source: None,
        };
        let json = serde_json::to_string(&cm).unwrap();
        assert!(!json.contains("description"));
        assert!(!json.contains("source"));
    }

    #[test]
    fn custom_metric_deserialize_defaults_missing_fields() {
        let json = r#"{"name":"test","formula":"@x"}"#;
        let cm: CustomMetric = serde_json::from_str(json).unwrap();
        assert_eq!(cm.name, "test");
        assert_eq!(cm.formula, "@x");
        assert_eq!(cm.description, None);
        assert_eq!(cm.provenance, MetricProvenance::User);
        assert_eq!(cm.source, None);
    }

    #[test]
    fn custom_metric_deserialize_preset_provenance() {
        let json = r#"{"name":"p","formula":"@x","provenance":"preset"}"#;
        let cm: CustomMetric = serde_json::from_str(json).unwrap();
        assert_eq!(cm.provenance, MetricProvenance::Preset);
    }

    // ── compute_derived_metrics ───────────────────────────────────────────

    fn make_batch(columns: Vec<(&str, Float64Array)>) -> RecordBatch {
        let fields: Vec<Arc<Field>> = columns
            .iter()
            .map(|(name, _)| Arc::new(Field::new(*name, DataType::Float64, true)))
            .collect();
        let schema = Arc::new(Schema::new(fields));
        let cols: Vec<Arc<dyn Array>> = columns
            .into_iter()
            .map(|(_, arr)| Arc::new(arr) as Arc<dyn Array>)
            .collect();
        RecordBatch::try_new(schema, cols).unwrap()
    }

    #[test]
    fn compute_single_metric_single_ref() {
        let batch = make_batch(vec![
            ("goals_per_90", Float64Array::from(vec![1.0, 2.0, 3.0])),
        ]);
        let metrics = vec![CustomMetric {
            name: "double_goals".into(),
            description: None,
            formula: "@goals_per_90 * 2".into(),
            provenance: MetricProvenance::User,
            source: None,
        }];
        let result = compute_derived_metrics(&batch, &metrics).unwrap();
        // Raw: [2.0, 4.0, 6.0] → percentile: 0, 50, 100
        let col = result
            .column(1)
            .as_any()
            .downcast_ref::<Float64Array>()
            .unwrap();
        assert_eq!(col.value(0), 0.0);
        assert_eq!(col.value(1), 50.0);
        assert_eq!(col.value(2), 100.0);
        assert_eq!(result.num_columns(), 2);
    }

    #[test]
    fn compute_metric_with_two_refs() {
        let batch = make_batch(vec![
            ("goals_per_90", Float64Array::from(vec![1.0, 2.0, 3.0])),
            ("assists_per_90", Float64Array::from(vec![2.0, 3.0, 4.0])),
        ]);
        let metrics = vec![CustomMetric {
            name: "g_plus_a".into(),
            description: None,
            formula: "@goals_per_90 + @assists_per_90".into(),
            provenance: MetricProvenance::User,
            source: None,
        }];
        let result = compute_derived_metrics(&batch, &metrics).unwrap();
        // Raw: [3.0, 5.0, 7.0] → percentile: 0, 50, 100
        let col = result
            .column(2)
            .as_any()
            .downcast_ref::<Float64Array>()
            .unwrap();
        assert_eq!(col.value(0), 0.0);
        assert_eq!(col.value(1), 50.0);
        assert_eq!(col.value(2), 100.0);
    }

    #[test]
    fn compute_all_same_values_gets_50_percentile() {
        let batch = make_batch(vec![
            ("x", Float64Array::from(vec![5.0, 5.0, 5.0])),
        ]);
        let metrics = vec![CustomMetric {
            name: "double_x".into(),
            description: None,
            formula: "@x * 2".into(),
            provenance: MetricProvenance::User,
            source: None,
        }];
        let result = compute_derived_metrics(&batch, &metrics).unwrap();
        // All raw = 10.0 → all_same → 50.0
        let col = result
            .column(1)
            .as_any()
            .downcast_ref::<Float64Array>()
            .unwrap();
        assert_eq!(col.value(0), 50.0);
        assert_eq!(col.value(1), 50.0);
        assert_eq!(col.value(2), 50.0);
    }

    #[test]
    fn compute_null_input_produces_null_output() {
        let batch = make_batch(vec![
            ("x", Float64Array::from(vec![Some(1.0), None, Some(3.0)])),
        ]);
        let metrics = vec![CustomMetric {
            name: "double_x".into(),
            description: None,
            formula: "@x * 2".into(),
            provenance: MetricProvenance::User,
            source: None,
        }];
        let result = compute_derived_metrics(&batch, &metrics).unwrap();
        let col = result
            .column(1)
            .as_any()
            .downcast_ref::<Float64Array>()
            .unwrap();
        assert_eq!(col.value(0), 0.0);
        assert!(col.is_null(1));
        assert_eq!(col.value(2), 100.0);
    }

    #[test]
    fn compute_missing_ref_produces_all_null() {
        let batch = make_batch(vec![
            ("x", Float64Array::from(vec![1.0, 2.0])),
        ]);
        let metrics = vec![CustomMetric {
            name: "broken".into(),
            description: None,
            formula: "@nonexistent + @x".into(),
            provenance: MetricProvenance::User,
            source: None,
        }];
        let result = compute_derived_metrics(&batch, &metrics).unwrap();
        // @nonexistent → NaN → NaN + finite = NaN → null
        let col = result
            .column(1)
            .as_any()
            .downcast_ref::<Float64Array>()
            .unwrap();
        assert!(col.is_null(0));
        assert!(col.is_null(1));
    }

    #[test]
    fn compute_chained_metric_references_prior_percentile_column() {
        let batch = make_batch(vec![
            ("x", Float64Array::from(vec![1.0, 2.0, 3.0])),
        ]);
        let metrics = vec![
            CustomMetric {
                name: "double_x".into(),
                description: None,
                formula: "@x * 2".into(),
                provenance: MetricProvenance::User,
                source: None,
            },
            CustomMetric {
                name: "triple_double".into(),
                description: None,
                formula: "@double_x * 3".into(),
                provenance: MetricProvenance::User,
                source: None,
            },
        ];
        let result = compute_derived_metrics(&batch, &metrics).unwrap();
        // First metric: double_x percentile = [0, 50, 100]
        // Second metric references the PERCENTILE column of double_x
        // Raw: [0*3, 50*3, 100*3] = [0, 150, 300] → percentile: [0, 50, 100]
        let col1 = result
            .column(1)
            .as_any()
            .downcast_ref::<Float64Array>()
            .unwrap();
        assert_eq!(col1.value(0), 0.0);
        assert_eq!(col1.value(1), 50.0);
        assert_eq!(col1.value(2), 100.0);

        let col2 = result
            .column(2)
            .as_any()
            .downcast_ref::<Float64Array>()
            .unwrap();
        assert_eq!(col2.value(0), 0.0);
        assert_eq!(col2.value(1), 50.0);
        assert_eq!(col2.value(2), 100.0);
    }

    #[test]
    fn compute_empty_metrics_returns_original_batch() {
        let batch = make_batch(vec![
            ("x", Float64Array::from(vec![1.0, 2.0])),
        ]);
        let result = compute_derived_metrics(&batch, &[]).unwrap();
        assert_eq!(result.num_columns(), 1);
        assert_eq!(result.num_rows(), 2);
    }

    #[test]
    fn compute_single_finite_value_gets_50_percentile() {
        let batch = make_batch(vec![
            ("x", Float64Array::from(vec![Some(5.0), None, None])),
        ]);
        let metrics = vec![CustomMetric {
            name: "id_x".into(),
            description: None,
            formula: "@x".into(),
            provenance: MetricProvenance::User,
            source: None,
        }];
        let result = compute_derived_metrics(&batch, &metrics).unwrap();
        // Only 1 finite value → pool.len() == 1 → all_same → 50.0
        let col = result
            .column(1)
            .as_any()
            .downcast_ref::<Float64Array>()
            .unwrap();
        assert_eq!(col.value(0), 50.0);
        assert!(col.is_null(1));
        assert!(col.is_null(2));
    }

    #[test]
    fn compute_new_column_name_appears_in_schema() {
        let batch = make_batch(vec![
            ("x", Float64Array::from(vec![1.0])),
        ]);
        let metrics = vec![CustomMetric {
            name: "my_metric".into(),
            description: None,
            formula: "@x".into(),
            provenance: MetricProvenance::User,
            source: None,
        }];
        let result = compute_derived_metrics(&batch, &metrics).unwrap();
        let schema = result.schema();
        let field_names: Vec<&str> = schema
            .fields()
            .iter()
            .map(|f| f.name().as_str())
            .collect();
        assert_eq!(field_names, vec!["x", "my_metric"]);
    }
}
